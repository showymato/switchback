import { and, asc, count, eq, max } from "drizzle-orm";
import { db } from "@/db";
import { bookings, partnerDocuments, privateFiles, vehicleDocuments, vehicleImages, vehicles } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { DOCUMENT_TYPES } from "@/lib/documents";
import { isUuid } from "@/lib/ids";
import { mediaUrl } from "@/lib/media";
import { requirePartner } from "@/server/partnerAccess";
import { getPartnerBookingDetail } from "@/server/queries/partners";
import { processListingPhoto, processPrivateFile, UploadError } from "./images";
import { takeAttempt, TOO_MANY } from "./rateLimit";
import { deleteFiles, newKey, putFile, storageAvailable, StorageUnavailableError } from "./storage";
import { getOperations, photoMinimumFor } from "./settings";

const MAX_LISTING_PHOTOS = 20;

async function partnerVehicle(vehicleId: unknown) {
  const { user, partner } = await requirePartner("fleet");
  const [vehicle] = isUuid(vehicleId) ? await db.select().from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1) : [];
  if (!vehicle || vehicle.partnerId !== partner.id) throw new UploadError("Vehicle not found.");
  return { user, partner, vehicle };
}

export async function handleUpload(form: FormData) {
  const user = await requireUser();
  if (!storageAvailable()) throw new StorageUnavailableError();
  if (!(await takeAttempt(`upload:${user.id}`, 150, 3600))) throw new UploadError(TOO_MANY);
  const file = form.get("file");
  if (!(file instanceof File)) throw new UploadError("Choose a file to upload.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const purpose = form.get("purpose");

  if (purpose === "listing") return uploadListingPhoto(form, buffer);

  const name = file.name.replace(/[^\p{L}\p{N}. _-]/gu, "").slice(0, 120) || "file";
  if (purpose === "partner_document" || purpose === "vehicle_document") {
    const documentType = String(form.get("documentType") ?? "");
    const owner = purpose === "partner_document" ? "partner" : "vehicle";
    if (DOCUMENT_TYPES[documentType]?.owner !== owner) throw new UploadError("Choose which document this is.");
    const target = owner === "vehicle" ? await partnerVehicle(form.get("vehicleId")) : { ...(await requirePartner("team")), vehicle: null };
    const { id } = await savePrivate({ buffer, name, allowPdf: true, purpose, userId: user.id, partnerId: target.partner.id, vehicleId: target.vehicle?.id });
    if (target.vehicle) {
      await db.insert(vehicleDocuments).values({ vehicleId: target.vehicle.id, documentType, fileKey: id, fileName: name });
    } else {
      await db.insert(partnerDocuments).values({ partnerId: target.partner.id, documentType, fileKey: id, fileName: name });
    }
    return { id, url: `/api/files/${id}` };
  }
  if (purpose === "inspection") {
    const { partner } = await requirePartner("handover");
    const detail = await getPartnerBookingDetail(partner.id, String(form.get("bookingId")));
    if (!detail || !["confirmed", "pickup_in_progress", "active", "return_in_progress"].includes(detail.booking.status)) {
      throw new UploadError("Photos can only be added during pickup or return.");
    }
    return savePrivate({ buffer, name, allowPdf: false, purpose, userId: user.id, partnerId: partner.id, bookingId: detail.booking.id });
  }
  if (purpose === "support") return savePrivate({ buffer, name, allowPdf: true, purpose, userId: user.id });
  throw new UploadError("Unknown upload type.");
}

async function savePrivate(input: {
  buffer: Buffer;
  name: string;
  allowPdf: boolean;
  purpose: (typeof privateFiles.$inferInsert)["purpose"];
  userId: string;
  partnerId?: string;
  vehicleId?: string;
  bookingId?: string;
}) {
  const { data, ext, contentType } = await processPrivateFile(input.buffer, input.allowPdf);
  const storageKey = newKey("private", input.purpose.replace("_", "-"), ext);
  await putFile(storageKey, data, contentType);
  const [row] = await db
    .insert(privateFiles)
    .values({
      storageKey, contentType, sizeBytes: data.length, originalName: input.name, purpose: input.purpose,
      uploadedByUserId: input.userId, partnerId: input.partnerId, vehicleId: input.vehicleId, bookingId: input.bookingId,
    })
    .returning({ id: privateFiles.id });
  return { id: row.id, url: `/api/files/${row.id}` };
}

async function uploadListingPhoto(form: FormData, buffer: Buffer) {
  const { vehicle } = await partnerVehicle(form.get("vehicleId"));
  const photo = await processListingPhoto(buffer);
  const fileKey = newKey("listing", vehicle.id, "webp");
  const thumbKey = newKey("listing", vehicle.id, "webp");
  await Promise.all([putFile(fileKey, photo.full, "image/webp"), putFile(thumbKey, photo.thumb, "image/webp")]);
  const values = { fileKey, thumbKey, width: photo.width, height: photo.height };

  const { row, old } = await db.transaction(async (tx) => {
    await tx.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.id, vehicle.id)).for("update");
    const replaceId = form.get("replaceId");
    if (isUuid(replaceId)) {
      const mine = and(eq(vehicleImages.id, replaceId), eq(vehicleImages.vehicleId, vehicle.id));
      const [old] = await tx.select().from(vehicleImages).where(mine).limit(1);
      if (!old) throw new UploadError("That photo no longer exists.");
      const [row] = await tx.update(vehicleImages).set(values).where(mine).returning();
      return { row, old };
    }
    const [{ n, last }] = await tx.select({ n: count(), last: max(vehicleImages.sortOrder) }).from(vehicleImages).where(eq(vehicleImages.vehicleId, vehicle.id));
    if (n >= MAX_LISTING_PHOTOS) throw new UploadError(`A listing can have up to ${MAX_LISTING_PHOTOS} photos.`);
    const [row] = await tx
      .insert(vehicleImages)
      .values({ ...values, vehicleId: vehicle.id, sortOrder: (last ?? -1) + 1, altText: [vehicle.make, vehicle.model, vehicle.year].filter(Boolean).join(" ") })
      .returning();
    return { row, old: null };
  });
  if (old) await deleteFiles([old.fileKey, old.thumbKey ?? ""]).catch((err) => console.error("[storage] old photo not deleted", err));
  return { id: row.id, url: mediaUrl(thumbKey) };
}

export async function deleteListingPhoto(photoId: unknown) {
  const [photo] = isUuid(photoId) ? await db.select().from(vehicleImages).where(eq(vehicleImages.id, photoId)).limit(1) : [];
  if (!photo) throw new UploadError("That photo no longer exists.");
  const { vehicle } = await partnerVehicle(photo.vehicleId);
  const minimum = photoMinimumFor(await getOperations(), vehicle.category);
  await db.transaction(async (tx) => {
    await tx.select({ id: vehicles.id }).from(vehicles).where(eq(vehicles.id, vehicle.id)).for("update");
    const rows = await tx.select({ id: vehicleImages.id }).from(vehicleImages).where(eq(vehicleImages.vehicleId, vehicle.id)).orderBy(asc(vehicleImages.sortOrder));
    if (vehicle.status === "published" && rows.length <= minimum) {
      throw new UploadError(`A live listing needs at least ${minimum} photos. Replace this one instead.`);
    }
    await tx.delete(vehicleImages).where(eq(vehicleImages.id, photo.id));
  });
  await deleteFiles([photo.fileKey, photo.thumbKey ?? ""]).catch((err) => console.error("[storage] photo not deleted", err));
}

/** Who may open a private file: admins, the partner it belongs to, the booking's customer, or its uploader. */
export async function findReadableFile(fileId: string) {
  const user = await requireUser();
  const [file] = isUuid(fileId) ? await db.select().from(privateFiles).where(eq(privateFiles.id, fileId)).limit(1) : [];
  if (!file) return null;
  const isAdmin = user.role === "admin" || user.role === "super_admin";
  if (isAdmin) return { file, user, isAdmin };
  if (file.uploadedByUserId === user.id && file.purpose === "support") return { file, user, isAdmin };
  if (user.role.startsWith("partner") && file.partnerId) {
    const permission = file.purpose === "inspection" ? "bookings" : file.purpose === "vehicle_document" ? "fleet" : "team";
    const access = await requirePartner(permission).catch(() => null);
    if (access?.partner.id === file.partnerId) return { file, user, isAdmin };
  }
  if (file.purpose === "inspection" && file.bookingId) {
    const [booking] = await db.select({ customer: bookings.customerUserId }).from(bookings).where(eq(bookings.id, file.bookingId)).limit(1);
    if (booking?.customer === user.id) return { file, user, isAdmin };
  }
  return null;
}

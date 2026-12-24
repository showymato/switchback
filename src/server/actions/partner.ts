"use server";

import crypto from "crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { and, asc, count, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  additionalCharges, authTokens, availabilityBlocks, bookings, inspections, partnerMembers, partners, pickupLocations,
  policyAcceptances, privateFiles, reviews, securityDeposits, users, vehicleDocuments, vehicleImages, vehicles, bookingPriceSnapshots, sessions,
  type StaffRole,
} from "@/db/schema";
import { PARTNER_POLICIES } from "@/content/legal";
import { hashPassword, startSession } from "@/lib/auth";
import { CHARGE_CATEGORIES, COMPUTED_CATEGORIES, type ChargeCategory } from "@/lib/deposit";
import { appUrl } from "@/lib/env";
import { TOWN_NAMES } from "@/lib/himachal";
import { isUuid } from "@/lib/ids";
import { ACCESSORIES, extraKmCharge, lateReturnCharge } from "@/lib/inspection";
import { parseIst } from "@/lib/search";
import { requirePartner } from "@/server/partnerAccess";
import { getPartnerBookingDetail } from "@/server/queries/partners";
import { isPostgresUniqueViolation, lockVehicle, OCCUPYING_STATUSES, releaseExpiredHolds } from "@/server/services/availability";
import { transitionBooking } from "@/server/services/bookingStateMachine";
import { markNoShow, requestCancellation } from "@/server/services/cancellation";
import { reconcileDeposit } from "@/server/services/deposits";
import { listingBlocker } from "@/server/services/inventory";
import { currentDocuments } from "@/server/services/legal";
import { flushEmails, notify, notifyAdmins } from "@/server/services/notifications";
import { formatPaise } from "@/server/services/pricing";
import { clientIp, takeAttempt, TOO_MANY } from "@/server/services/rateLimit";
import { getOperations, photoMinimumFor } from "@/server/services/settings";
import type { ActionResult } from "./auth";
import { attempt, filled, FormError, invalid, passwordField, phoneField } from "./shared";

const optionalText = (max: number) => z.string().trim().max(max).optional();
const rupees = (label: string, min = 0) => z.coerce.number(`Enter ${label}`).int(`${label} must be whole rupees`).min(min, `${label} must be at least ₹${min}`).max(1_000_000);
const wholeNumber = (min: number, max: number) => z.coerce.number().int().min(min).max(max).optional();
const uuid = z.string().refine(isUuid, "Not found");

// ── Joining ─────────────────────────────────────────────────────────────────

const applySchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: phoneField,
  password: passwordField,
  businessName: z.string().trim().min(2, "Enter the business name").max(120),
  contactPhone: phoneField,
  city: z.enum(TOWN_NAMES, "Choose a town"),
  addressLine1: z.string().trim().min(4, "Enter the business address").max(300),
  gstin: optionalText(15),
  panNumber: optionalText(10),
  rentalSchemeLicenceNumber: optionalText(60),
  acceptTerms: z.literal("on", "Please read and accept the partner terms and privacy policy"),
});

export async function applyAsPartnerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = applySchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await takeAttempt(`partner-apply:${await clientIp()}`, 5, 3600))) return { ok: false, error: TOO_MANY };
  const data = parsed.data;
  const passwordHash = await hashPassword(data.password);
  const documents = await currentDocuments(PARTNER_POLICIES);

  const userId = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ fullName: data.fullName, email: data.email, phone: data.phone, passwordHash, role: "partner_owner" })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });
    if (!user) return null;
    const [partner] = await tx
      .insert(partners)
      .values({
        ownerUserId: user.id,
        businessName: data.businessName,
        contactPhone: data.contactPhone,
        contactEmail: data.email,
        addressLine1: data.addressLine1,
        city: data.city,
        gstin: data.gstin,
        panNumber: data.panNumber,
        rentalSchemeLicenceNumber: data.rentalSchemeLicenceNumber,
        // Submitted once the documents are uploaded: see submitApplicationAction.
        status: "draft",
        policyAgreedAt: new Date(),
      })
      .returning({ id: partners.id });
    await tx.insert(policyAcceptances).values({
      userId: user.id,
      partnerId: partner.id,
      context: "partner_application",
      documents,
      statement: "I have read and accept the partner terms and the privacy policy.",
    });
    return user.id;
  });
  if (!userId) return { ok: false, error: "An account with that email already exists.", fieldErrors: { email: "Already registered" } };

  await startSession(userId);
  redirect("/partner/verification");
}

export async function submitApplicationAction(): Promise<ActionResult> {
  return attempt(async () => {
    const { partner, role } = await requirePartner("team");
    if (role !== "owner") throw new FormError("Only the owner can submit the application.");
    if (!["draft", "changes_required", "rejected"].includes(partner.status)) throw new FormError("Your application is already with our team.");
    const { requiredPartnerDocuments } = await getOperations();
    const docs = await db.query.partnerDocuments.findMany({ where: (d, { eq: is }) => is(d.partnerId, partner.id) });
    const missing = requiredPartnerDocuments.filter((type) => !docs.some((d) => d.documentType === type && d.status !== "rejected"));
    if (missing.length > 0) throw new FormError("Upload every required document before you submit.");
    await db.transaction(async (tx) => {
      await tx.update(partners).set({ status: "submitted", rejectionReason: null, updatedAt: new Date() }).where(eq(partners.id, partner.id));
      await notifyAdmins(tx, {
        template: "partner.submitted",
        key: `${partner.id}:${Date.now()}`,
        subject: `Partner application: ${partner.businessName}`,
        body: "Ready for review.",
        href: `/admin/partners/${partner.id}`,
      });
    });
    after(() => flushEmails(10));
    revalidatePath("/partner", "layout");
    return undefined;
  });
}

// ── Vehicles ────────────────────────────────────────────────────────────────

const vehicleSchema = z.object({
  category: z.enum(["motorcycle", "scooter", "car", "suv"], "Choose a category"),
  make: z.string().trim().min(1, "Enter the make").max(60),
  model: z.string().trim().min(1, "Enter the model").max(80),
  year: z.coerce.number().int().min(1990, "Check the year").max(new Date().getFullYear() + 1, "Check the year").optional(),
  transmission: z.enum(["manual", "automatic"]).optional(),
  fuelType: z.enum(["petrol", "diesel", "electric", "hybrid"]).optional(),
  seatingCapacity: wholeNumber(1, 12),
  engineCc: wholeNumber(40, 8000),
  registrationNumber: z.string().trim().toUpperCase().min(4, "Enter the registration number").max(20),
  pickupLocationId: uuid.optional(),
  dailyRatePaise: rupees("Daily rate", 1),
  hourlyRatePaise: rupees("Hourly rate", 1).optional(),
  weekendRatePaise: rupees("Weekend rate", 1).optional(),
  securityDepositPaise: rupees("Security deposit"),
  includedKmPerDay: wholeNumber(1, 2000),
  extraKmRatePaise: rupees("Extra-kilometre rate").optional(),
  deliveryChargePaise: rupees("Delivery charge").optional(),
  lateFeePerHourPaise: rupees("Late-return rate").optional(),
  minDriverAge: wholeNumber(18, 80),
  minLicenceYears: wholeNumber(0, 30),
  fuelPolicy: optionalText(200),
  usageRestrictions: optionalText(500),
  luggage: optionalText(120),
  minRentalHours: z.coerce.number("Enter the shortest rental").int().min(1).max(720),
  offersDelivery: z.literal("on").optional(),
  description: optionalText(3000),
  features: optionalText(500),
  eligibilityRequirements: optionalText(500),
});

const splitList = (value?: string) => (value ? value.split(",").map((f) => f.trim()).filter(Boolean).slice(0, 20) : []);
// Partners enter whole rupees; money is stored in paise everywhere else.
const toPaise = (value?: number) => (value == null ? null : value * 100);

const slugify = (input: string) => input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function vehicleValues(d: z.infer<typeof vehicleSchema>) {
  return {
    category: d.category, make: d.make, model: d.model,
    year: d.year ?? null, transmission: d.transmission ?? null, fuelType: d.fuelType ?? null,
    seatingCapacity: d.seatingCapacity ?? null, engineCc: d.engineCc ?? null,
    registrationNumber: d.registrationNumber,
    pickupLocationId: d.pickupLocationId ?? null,
    pickupMethods: d.offersDelivery ? (["partner_counter", "hotel_delivery"] as const).slice() : (["partner_counter"] as const).slice(),
    dailyRatePaise: d.dailyRatePaise * 100,
    hourlyRatePaise: toPaise(d.hourlyRatePaise),
    weekendRatePaise: toPaise(d.weekendRatePaise),
    securityDepositPaise: d.securityDepositPaise * 100,
    includedKmPerDay: d.includedKmPerDay ?? null,
    extraKmRatePaise: toPaise(d.extraKmRatePaise),
    deliveryChargePaise: d.offersDelivery ? (toPaise(d.deliveryChargePaise) ?? 0) : 0,
    lateFeePerHourPaise: toPaise(d.lateFeePerHourPaise),
    minDriverAge: d.minDriverAge ?? null, minLicenceYears: d.minLicenceYears ?? null,
    fuelPolicy: d.fuelPolicy ?? null, usageRestrictions: d.usageRestrictions ?? null, luggage: d.luggage ?? null,
    minRentalHours: d.minRentalHours,
    description: d.description ?? null,
    features: splitList(d.features),
    eligibilityRequirements: splitList(d.eligibilityRequirements),
  };
}

async function checkLocation(partnerId: string, locationId?: string) {
  if (!locationId) return;
  const [location] = await db.select({ partnerId: pickupLocations.partnerId }).from(pickupLocations).where(eq(pickupLocations.id, locationId)).limit(1);
  if (location?.partnerId !== partnerId) throw new FormError("Choose one of your own pickup counters.");
}

async function ownVehicle(partnerId: string, vehicleId: unknown) {
  const [vehicle] = isUuid(vehicleId) ? await db.select().from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1) : [];
  if (!vehicle || vehicle.partnerId !== partnerId) throw new FormError("Vehicle not found.");
  return vehicle;
}

const DUPLICATE = "A vehicle with that registration number is already listed.";

export async function createVehicleAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = vehicleSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  const result = await attempt(async () => {
    const { partner } = await requirePartner("fleet");
    await checkLocation(partner.id, parsed.data.pickupLocationId);
    const d = parsed.data;
    try {
      const [row] = await db
        .insert(vehicles)
        .values({ ...vehicleValues(d), partnerId: partner.id, slug: `${slugify(`${d.make}-${d.model}`)}-${crypto.randomBytes(3).toString("hex")}`, status: "draft", isListed: false })
        .returning({ id: vehicles.id });
      return row.id;
    } catch (err) {
      if (isPostgresUniqueViolation(err)) throw new FormError(DUPLICATE);
      throw err;
    }
  });
  if (!result.ok) return result;
  redirect(`/partner/vehicles/${result.data}?step=photos`);
}

/** Changes that alter what an admin approved. Prices, limits and wording don't need a new review. */
const REVIEWED_FIELDS = ["category", "make", "model", "year", "registrationNumber"] as const;

export async function updateVehicleAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = vehicleSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  return attempt(async () => {
    const { partner } = await requirePartner("fleet");
    const vehicle = await ownVehicle(partner.id, formData.get("vehicleId"));
    await checkLocation(partner.id, parsed.data.pickupLocationId);
    const next = vehicleValues(parsed.data);
    const needsReview = vehicle.status === "published" && REVIEWED_FIELDS.some((f) => next[f] !== vehicle[f]);
    try {
      await db
        .update(vehicles)
        .set({ ...next, updatedAt: new Date(), ...(needsReview ? { status: "submitted" as const, isListed: false } : {}) })
        .where(eq(vehicles.id, vehicle.id));
    } catch (err) {
      if (isPostgresUniqueViolation(err)) throw new FormError(DUPLICATE);
      throw err;
    }
    revalidatePath("/partner/vehicles", "layout");
    return undefined;
  });
}

export async function submitVehicleAction(vehicleId: string): Promise<ActionResult> {
  return attempt(async () => {
    const { partner } = await requirePartner("fleet");
    const vehicle = await ownVehicle(partner.id, vehicleId);
    if (!["draft", "rejected"].includes(vehicle.status)) throw new FormError("This vehicle has already been submitted.");
    const ops = await getOperations();
    const [{ n }] = await db.select({ n: count() }).from(vehicleImages).where(eq(vehicleImages.vehicleId, vehicle.id));
    const needed = photoMinimumFor(ops, vehicle.category);
    if (n < needed) throw new FormError(`Add at least ${needed} photos first. You have ${n}.`);
    const docs = await db.select().from(vehicleDocuments).where(eq(vehicleDocuments.vehicleId, vehicle.id));
    if (ops.requiredVehicleDocuments.some((type) => !docs.some((d) => d.documentType === type && d.status !== "rejected"))) {
      throw new FormError("Upload every required document first.");
    }
    if (!vehicle.pickupLocationId) throw new FormError("Choose a pickup counter first.");
    await db.transaction(async (tx) => {
      await tx.update(vehicles).set({ status: "submitted", rejectionReason: null, updatedAt: new Date() }).where(eq(vehicles.id, vehicle.id));
      await notifyAdmins(tx, {
        template: "vehicle.submitted",
        key: `${vehicle.id}:${Date.now()}`,
        subject: `Vehicle to review: ${vehicle.make} ${vehicle.model}`,
        body: `${partner.businessName} submitted ${vehicle.registrationNumber}.`,
        href: `/admin/vehicles/${vehicle.id}`,
      });
    });
    revalidatePath("/partner/vehicles", "layout");
    return undefined;
  });
}

/** Pause or resume an approved listing, or archive it. Bookings already made are not affected. */
export async function setVehicleStateAction(vehicleId: string, to: "pause" | "resume" | "archive" | "restore"): Promise<ActionResult> {
  return attempt(async () => {
    const { partner } = await requirePartner("fleet");
    const vehicle = await ownVehicle(partner.id, vehicleId);
    const set = (values: Partial<typeof vehicles.$inferInsert>) => db.update(vehicles).set({ ...values, updatedAt: new Date() }).where(eq(vehicles.id, vehicle.id));
    if (to === "pause" && vehicle.status === "published") await set({ isListed: false });
    else if (to === "resume" && vehicle.status === "published") {
      const blocker = await listingBlocker(db, vehicle);
      if (blocker && !partner.isDemo) throw new FormError(blocker);
      await set({ isListed: true });
    } else if (to === "archive" && vehicle.status !== "suspended") {
      const [open] = await db
        .select({ id: bookings.id })
        .from(bookings)
        .where(and(eq(bookings.vehicleId, vehicle.id), inArray(bookings.status, [...OCCUPYING_STATUSES]), gt(bookings.endsAt, new Date())))
        .limit(1);
      if (open) throw new FormError("This vehicle still has upcoming bookings. Finish or cancel them first.");
      await set({ status: "archived", isListed: false });
    } else if (to === "restore" && vehicle.status === "archived") await set({ status: "draft" });
    else throw new FormError("That isn’t possible for this vehicle right now.");
    revalidatePath("/partner/vehicles", "layout");
    return undefined;
  });
}

/** Saves the order shown on the listing. The first photo is the cover. */
export async function reorderPhotosAction(vehicleId: string, ids: string[]): Promise<ActionResult> {
  return attempt(async () => {
    const { partner } = await requirePartner("fleet");
    const vehicle = await ownVehicle(partner.id, vehicleId);
    await db.transaction(async (tx) => {
      const rows = await tx.select({ id: vehicleImages.id }).from(vehicleImages).where(eq(vehicleImages.vehicleId, vehicle.id)).orderBy(asc(vehicleImages.sortOrder));
      const known = new Set(rows.map((r) => r.id));
      const order = [...new Set(ids.filter((id) => known.has(id))), ...rows.map((r) => r.id).filter((id) => !ids.includes(id))];
      for (const [i, id] of order.entries()) await tx.update(vehicleImages).set({ sortOrder: i }).where(eq(vehicleImages.id, id));
    });
    revalidatePath(`/partner/vehicles/${vehicle.id}`);
    return undefined;
  });
}

// ── Counters and calendar ───────────────────────────────────────────────────

const coordinate = (min: number, max: number, message: string) =>
  z.string().trim().optional().refine((v) => v === undefined || (Number(v) >= min && Number(v) <= max), message);

const locationSchema = z
  .object({
    name: z.string().trim().min(2, "Name this counter").max(120),
    addressLine: z.string().trim().min(4, "Enter the address").max(300),
    town: z.enum(TOWN_NAMES, "Choose a town"),
    area: z.string().trim().min(2, "Enter the area").max(80),
    openingTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose an opening time"),
    closingTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a closing time"),
    // A real coordinate in or around Himachal, so a typo can't drop a pin in the ocean.
    latitude: coordinate(30, 34, "Latitude must be within Himachal Pradesh (30–34°N)."),
    longitude: coordinate(75, 80, "Longitude must be within Himachal Pradesh (75–80°E)."),
    pickupInstructions: optionalText(600),
  })
  .refine((d) => d.closingTime > d.openingTime, { path: ["closingTime"], message: "Closing time must be after opening time" })
  .refine((d) => Boolean(d.latitude) === Boolean(d.longitude), { path: ["latitude"], message: "Enter both latitude and longitude, or leave both empty." });

export async function createPickupLocationAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = locationSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  return attempt(async () => {
    const { partner } = await requirePartner("fleet");
    const id = formData.get("locationId");
    if (isUuid(id)) {
      await checkLocation(partner.id, id);
      await db.update(pickupLocations).set(parsed.data).where(eq(pickupLocations.id, id));
    } else await db.insert(pickupLocations).values({ partnerId: partner.id, ...parsed.data });
    revalidatePath("/partner", "layout");
    return undefined;
  });
}

const blockSchema = z.object({
  vehicleId: uuid,
  startsAt: z.string(),
  endsAt: z.string(),
  kind: z.enum(["maintenance", "offline_booking", "other"]).default("maintenance"),
  reason: z.string().trim().min(2, "Add a short note").max(200),
});

export async function blockMaintenanceAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = blockSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  return attempt(async () => {
    const { user, partner } = await requirePartner("fleet");
    const vehicle = await ownVehicle(partner.id, parsed.data.vehicleId);
    const startsAt = parseIst(parsed.data.startsAt);
    const endsAt = parseIst(parsed.data.endsAt);
    if (!startsAt || !endsAt) throw new FormError("Choose valid start and end dates.");
    if (endsAt <= startsAt) throw new FormError("The end must be after the start.");
    if (endsAt < new Date()) throw new FormError("That time has already passed.");
    await db.transaction(async (tx) => {
      await lockVehicle(tx, vehicle.id);
      await releaseExpiredHolds(tx, vehicle.id);
      const [clash] = await tx
        .select({ reference: bookings.reference })
        .from(bookings)
        .where(and(eq(bookings.vehicleId, vehicle.id), inArray(bookings.status, [...OCCUPYING_STATUSES]), lt(bookings.startsAt, endsAt), gt(bookings.endsAt, startsAt)))
        .limit(1);
      if (clash) throw new FormError(`Booking ${clash.reference} already covers some of these dates.`);
      await tx.insert(availabilityBlocks).values({ vehicleId: vehicle.id, startsAt, endsAt, kind: parsed.data.kind, reason: parsed.data.reason, createdByUserId: user.id });
    });
    revalidatePath("/partner", "layout");
    return undefined;
  });
}

export async function removeBlockAction(blockId: string): Promise<ActionResult> {
  return attempt(async () => {
    const { partner } = await requirePartner("fleet");
    const [block] = isUuid(blockId) ? await db.select().from(availabilityBlocks).where(eq(availabilityBlocks.id, blockId)).limit(1) : [];
    if (!block) throw new FormError("That block no longer exists.");
    await ownVehicle(partner.id, block.vehicleId);
    await db.delete(availabilityBlocks).where(eq(availabilityBlocks.id, block.id));
    revalidatePath("/partner", "layout");
    return undefined;
  });
}

// ── Handover and return ─────────────────────────────────────────────────────

const inspectionSchema = z.object({
  bookingId: uuid,
  type: z.enum(["handover", "return"]),
  odometerReading: z.coerce.number("Enter the odometer reading").int().min(0).max(2_000_000),
  fuelOrChargeLevelPercent: z.coerce.number("Enter the fuel or charge level").int().min(0).max(100),
  conditionNotes: optionalText(3000),
  licenceSeen: z.literal("on").optional(),
});

const MIN_INSPECTION_PHOTOS = 4;

/** Files this partner uploaded for this booking, so nobody can attach someone else's. */
async function bookingPhotos(bookingId: string, ids: FormDataEntryValue[]) {
  const wanted = ids.filter(isUuid);
  if (wanted.length === 0) return [];
  const rows = await db
    .select({ id: privateFiles.id })
    .from(privateFiles)
    .where(and(inArray(privateFiles.id, wanted), eq(privateFiles.bookingId, bookingId), eq(privateFiles.purpose, "inspection")));
  return rows.map((r) => r.id);
}

export async function recordInspectionAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = inspectionSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  return attempt(async () => {
    const { user, partner } = await requirePartner("handover");
    const detail = await getPartnerBookingDetail(partner.id, d.bookingId);
    if (!detail) throw new FormError("Booking not found.");
    const { booking, vehicle } = detail;
    const photos = await bookingPhotos(booking.id, formData.getAll("photoIds"));
    if (photos.length < MIN_INSPECTION_PHOTOS) throw new FormError(`Add at least ${MIN_INSPECTION_PHOTOS} photos: front, back and both sides.`);
    if (d.type === "handover" && !d.licenceSeen) throw new FormError("Confirm that you checked the driver’s original licence.");

    const [pickup] = await db.select().from(inspections).where(and(eq(inspections.bookingId, booking.id), eq(inspections.type, "handover"))).limit(1);
    if (d.type === "return" && pickup?.odometerReading != null && d.odometerReading < pickup.odometerReading) {
      throw new FormError(`The odometer can’t be lower than at pickup (${pickup.odometerReading} km).`);
    }
    const accessories = Object.fromEntries(ACCESSORIES.map((a) => [a.key, formData.get(`accessory_${a.key}`) === "on"]));
    const actor = { bookingId: booking.id, actorUserId: user.id, actorRole: user.role };

    await db.transaction(async (tx) => {
      // The state machine locks the booking first, so pressing the button twice records one inspection.
      if (d.type === "handover") {
        if (booking.status === "confirmed") await transitionBooking(tx, { ...actor, to: "pickup_in_progress", reason: "Pickup inspection started" });
        await transitionBooking(tx, { ...actor, to: "active", reason: "Vehicle handed over" });
      } else {
        if (booking.status === "active") await transitionBooking(tx, { ...actor, to: "return_in_progress", reason: "Return inspection started" });
        await transitionBooking(tx, { ...actor, to: "completed", reason: "Vehicle returned" });
      }
      const now = new Date();
      await tx.insert(inspections).values({
        bookingId: booking.id,
        type: d.type,
        performedByUserId: user.id,
        odometerReading: d.odometerReading,
        fuelOrChargeLevelPercent: d.fuelOrChargeLevelPercent,
        conditionNotes: d.conditionNotes,
        photoFileKeys: photos,
        accessoriesChecklist: accessories,
        performedAt: now,
      });

      if (d.type === "return") {
        const [snapshot] = await tx.select().from(bookingPriceSnapshots).where(eq(bookingPriceSnapshots.bookingId, booking.id)).limit(1);
        const [deposit] = await tx.select().from(securityDeposits).where(eq(securityDeposits.bookingId, booking.id)).limit(1);
        let room = deposit?.amountPaise ?? 0;
        const km = extraKmCharge({
          drivenKm: pickup?.odometerReading == null ? null : d.odometerReading - pickup.odometerReading,
          includedKm: snapshot.includedKm,
          ratePaise: snapshot.extraKmRatePaise,
        });
        const late = lateReturnCharge({ dueAt: booking.endsAt, returnedAt: now, ratePaise: snapshot.rentalTerms?.lateFeePerHourPaise ?? null });
        for (const [category, charge] of [["extra_km", km], ["late_return", late]] as const) {
          const amountPaise = Math.min(charge?.amountPaise ?? 0, room);
          if (!charge || amountPaise <= 0) continue;
          room -= amountPaise;
          await tx.insert(additionalCharges).values({ bookingId: booking.id, raisedByUserId: user.id, category, reason: charge.reason, amountPaise });
        }
        for (const claim of parseClaims(formData)) {
          if (claim.amountPaise > room) throw new FormError(`Deductions can’t add up to more than the deposit. ${formatPaise(room)} is left.`);
          room -= claim.amountPaise;
          const evidence = photos.filter((id) => claim.photoIds.includes(id));
          if (CHARGE_CATEGORIES[claim.category].needsPhoto && evidence.length === 0) {
            throw new FormError(`Choose at least one photo that shows: ${CHARGE_CATEGORIES[claim.category].label.toLowerCase()}.`);
          }
          await tx.insert(additionalCharges).values({
            bookingId: booking.id, raisedByUserId: user.id, category: claim.category, reason: claim.reason, amountPaise: claim.amountPaise, evidenceFileKeys: evidence,
          });
        }
        await reconcileDeposit(tx, booking.id);
      }
      await notify(tx, {
        userId: booking.customerUserId,
        template: `inspection.${d.type}`,
        key: booking.id,
        subject: d.type === "handover" ? `Check the pickup record for your ${vehicle.make} ${vehicle.model}` : `Your ${vehicle.make} ${vehicle.model} is back`,
        body: d.type === "handover"
          ? "Look through the photos, odometer and fuel level, then confirm them or add a comment. This record protects your deposit."
          : "See the return record and what happens to your deposit. If the partner proposed a deduction, you can accept or dispute it.",
        href: `/account/bookings/${booking.id}`,
        essential: true,
      });
    });
    after(() => flushEmails(10));
    revalidatePath(`/partner/bookings/${booking.id}`);
    return undefined;
  });
}

const claimSchema = z.array(
  z.object({
    category: z.enum(Object.keys(CHARGE_CATEGORIES) as [ChargeCategory, ...ChargeCategory[]]).refine((c) => !COMPUTED_CATEGORIES.includes(c)),
    reason: z.string().trim().min(5).max(500),
    amountRupees: z.number().int().min(1).max(1_000_000),
    photoIds: z.array(z.string()).max(20),
  })
).max(8);

function parseClaims(formData: FormData) {
  const raw = formData.get("claims");
  if (typeof raw !== "string" || !raw) return [];
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new FormError("We couldn’t read the deductions. Please add them again.");
  }
  const parsed = claimSchema.safeParse(json);
  if (!parsed.success) throw new FormError("Each deduction needs a reason and an amount in whole rupees.");
  return parsed.data.map((c) => ({ ...c, amountPaise: c.amountRupees * 100 }));
}

export async function partnerCancelFormAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const bookingId = formData.get("bookingId");
    const reason = String(formData.get("reason") ?? "");
    const { user, partner } = await requirePartner("fleet");
    if (!isUuid(bookingId)) throw new FormError("Booking not found.");
    if (reason.trim().length < 5) throw new FormError("Tell the customer why, in a few words.");
    await requestCancellation({ bookingId, actorUserId: user.id, actorRole: user.role, partnerId: partner.id, reason: reason.trim().slice(0, 500) });
    after(() => flushEmails(10));
    revalidatePath("/partner", "layout");
    return undefined;
  });
}

export async function markNoShowAction(bookingId: string): Promise<ActionResult> {
  return attempt(async () => {
    const { user, partner } = await requirePartner("handover");
    if (!isUuid(bookingId)) throw new FormError("Booking not found.");
    await markNoShow({ bookingId, partnerId: partner.id, actorUserId: user.id, actorRole: user.role });
    after(() => flushEmails(10));
    revalidatePath("/partner", "layout");
    return undefined;
  });
}

// ── Reviews and team ────────────────────────────────────────────────────────

export async function respondToReviewAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { partner } = await requirePartner("bookings");
    const reviewId = formData.get("reviewId");
    const [row] = isUuid(reviewId)
      ? await db.select({ review: reviews, partnerId: vehicles.partnerId }).from(reviews).innerJoin(vehicles, eq(reviews.vehicleId, vehicles.id)).where(eq(reviews.id, reviewId)).limit(1)
      : [];
    if (!row || row.partnerId !== partner.id) throw new FormError("Review not found.");
    if (formData.get("intent") === "report") {
      const reason = String(formData.get("text") ?? "").trim();
      if (reason.length < 10) throw new FormError("Say which rule the review breaks.");
      await db.update(reviews).set({ reportedAt: new Date(), reportReason: reason.slice(0, 500) }).where(eq(reviews.id, row.review.id));
    } else {
      const text = String(formData.get("text") ?? "").trim();
      if (text.length < 5) throw new FormError("Write a short reply.");
      if (row.review.partnerResponse) throw new FormError("You have already replied to this review.");
      await db.update(reviews).set({ partnerResponse: text.slice(0, 1000), partnerRespondedAt: new Date() }).where(and(eq(reviews.id, row.review.id), isNull(reviews.partnerResponse)));
    }
    revalidatePath("/partner/reviews");
    return undefined;
  });
}

export async function inviteStaffAction(_prev: ActionResult<{ link: string }> | null, formData: FormData): Promise<ActionResult<{ link: string }>> {
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().email("Enter a valid email"), role: z.enum(["manager", "counter", "finance"], "Choose a role") })
    .safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  return attempt(async () => {
    const { partner } = await requirePartner("team");
    if (!(await takeAttempt(`staff-invite:${partner.id}`, 20, 86_400))) throw new FormError(TOO_MANY);
    const token = crypto.randomBytes(32).toString("base64url");
    await db.insert(authTokens).values({
      purpose: "staff_invite",
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      payload: { partnerId: partner.id, email: parsed.data.email, role: parsed.data.role },
      expiresAt: new Date(Date.now() + 7 * 86_400_000),
    });
    // Shown to the owner to pass on themselves; we don't email people who never signed up.
    return { link: appUrl(`/join?token=${token}`) };
  });
}

export async function updateStaffAction(memberId: string, change: StaffRole | "remove"): Promise<ActionResult> {
  return attempt(async () => {
    const { partner } = await requirePartner("team");
    if (!isUuid(memberId) || !["manager", "counter", "finance", "remove"].includes(change)) throw new FormError("Team member not found.");
    const mine = and(eq(partnerMembers.id, memberId), eq(partnerMembers.partnerId, partner.id));
    if (change === "remove") {
      await db.transaction(async (tx) => {
        const [member] = await tx.delete(partnerMembers).where(mine).returning();
        if (!member) throw new FormError("Team member not found.");
        await tx.update(users).set({ isActive: false }).where(eq(users.id, member.userId));
        await tx.delete(sessions).where(eq(sessions.userId, member.userId));
      });
    } else await db.update(partnerMembers).set({ staffRole: change }).where(mine);
    revalidatePath("/partner/team");
    return undefined;
  });
}

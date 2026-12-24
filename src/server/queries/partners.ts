import { and, asc, desc, eq, gt, gte, inArray, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { isUuid } from "@/lib/ids";
import {
  additionalCharges,
  availabilityBlocks,
  bookingPriceSnapshots,
  bookings,
  inspections,
  partnerDocuments,
  partnerPayouts,
  reviews,
  securityDeposits,
  vehicleDocuments,
  partnerLedgerEntries,
  partnerMembers,
  partners,
  pickupLocations,
  users,
  vehicleImages,
  vehicles,
} from "@/db/schema";

/** The business someone owns or works for. What they may do there is decided in partnerAccess.ts. */
export const getPartnerForUser = cache(async (userId: string) => {
  const [owned] = await db.select().from(partners).where(eq(partners.ownerUserId, userId)).limit(1);
  if (owned) return { partner: owned, role: "owner" as const };
  const [member] = await db
    .select({ partner: partners, role: partnerMembers.staffRole })
    .from(partnerMembers)
    .innerJoin(partners, eq(partnerMembers.partnerId, partners.id))
    .where(eq(partnerMembers.userId, userId))
    .limit(1);
  return member ?? null;
});

export async function listPartnerVehicles(partnerId: string) {
  const vehicleRows = await db.select().from(vehicles).where(eq(vehicles.partnerId, partnerId)).orderBy(desc(vehicles.createdAt));
  if (vehicleRows.length === 0) return [];
  const images = await db
    .select()
    .from(vehicleImages)
    .where(inArray(vehicleImages.vehicleId, vehicleRows.map((v) => v.id)))
    .orderBy(asc(vehicleImages.sortOrder));
  const byVehicle = new Map<string, typeof images>();
  for (const img of images) byVehicle.set(img.vehicleId, [...(byVehicle.get(img.vehicleId) ?? []), img]);
  return vehicleRows.map((v) => ({ vehicle: v, images: byVehicle.get(v.id) ?? [] }));
}

export async function listPartnerPickupLocations(partnerId: string) {
  return db.select().from(pickupLocations).where(eq(pickupLocations.partnerId, partnerId));
}

export async function listPartnerBookings(partnerId: string) {
  return db
    .select({ booking: bookings, vehicle: vehicles, customer: users })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .innerJoin(users, eq(bookings.customerUserId, users.id))
    .where(eq(vehicles.partnerId, partnerId))
    .orderBy(desc(bookings.createdAt));
}

export async function getPartnerBookingDetail(partnerId: string, bookingId: string) {
  if (!isUuid(bookingId)) return null;
  const [row] = await db
    .select({ booking: bookings, vehicle: vehicles, customer: users })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .innerJoin(users, eq(bookings.customerUserId, users.id))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!row || row.vehicle.partnerId !== partnerId) return null;

  const [snapshot] = await db
    .select()
    .from(bookingPriceSnapshots)
    .where(eq(bookingPriceSnapshots.bookingId, bookingId))
    .orderBy(desc(bookingPriceSnapshots.createdAt))
    .limit(1);

  const record = await getRentalRecord(bookingId);
  return { ...row, snapshot: snapshot ?? null, ...record };
}

export async function getPartnerLedgerSummary(partnerId: string) {
  const rows = await db
    .select({ type: partnerLedgerEntries.type, total: sql<string>`sum(${partnerLedgerEntries.amountPaise})` })
    .from(partnerLedgerEntries)
    .where(eq(partnerLedgerEntries.partnerId, partnerId))
    .groupBy(partnerLedgerEntries.type);

  const totals: Record<string, number> = {};
  for (const r of rows) totals[r.type] = Number(r.total);
  const balance = Object.values(totals).reduce((sum, v) => sum + v, 0);

  const entries = await db
    .select()
    .from(partnerLedgerEntries)
    .where(eq(partnerLedgerEntries.partnerId, partnerId))
    .orderBy(desc(partnerLedgerEntries.createdAt))
    .limit(50);

  return { totals, balance, entries };
}

/** Inspections, proposed deductions and deposit of one booking. Callers check access first. */
export async function getRentalRecord(bookingId: string) {
  const [inspectionRows, charges, [deposit]] = await Promise.all([
    db.select().from(inspections).where(eq(inspections.bookingId, bookingId)).orderBy(asc(inspections.performedAt)),
    db.select().from(additionalCharges).where(eq(additionalCharges.bookingId, bookingId)).orderBy(asc(additionalCharges.createdAt)),
    db.select().from(securityDeposits).where(eq(securityDeposits.bookingId, bookingId)).limit(1),
  ]);
  return { inspections: inspectionRows, charges, deposit: deposit ?? null };
}

export async function getPartnerVehicle(partnerId: string, vehicleId: string) {
  if (!isUuid(vehicleId)) return null;
  const [vehicle] = await db.select().from(vehicles).where(and(eq(vehicles.id, vehicleId), eq(vehicles.partnerId, partnerId))).limit(1);
  if (!vehicle) return null;
  const [images, documents] = await Promise.all([
    db.select().from(vehicleImages).where(eq(vehicleImages.vehicleId, vehicleId)).orderBy(asc(vehicleImages.sortOrder)),
    db.select().from(vehicleDocuments).where(eq(vehicleDocuments.vehicleId, vehicleId)).orderBy(desc(vehicleDocuments.createdAt)),
  ]);
  return { vehicle, images, documents };
}

export async function listPartnerDocuments(partnerId: string) {
  return db.select().from(partnerDocuments).where(eq(partnerDocuments.partnerId, partnerId)).orderBy(desc(partnerDocuments.createdAt));
}

/** Everything that occupies the fleet from `from` until `to`: paid and held bookings, and blocks. */
export async function getFleetCalendar(partnerId: string, from: Date, to: Date) {
  const [booked, blocks] = await Promise.all([
    db
      .select({ id: bookings.id, vehicleId: bookings.vehicleId, reference: bookings.reference, status: bookings.status, startsAt: bookings.startsAt, endsAt: bookings.endsAt })
      .from(bookings)
      .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
      .where(
        and(
          eq(vehicles.partnerId, partnerId),
          inArray(bookings.status, ["pending_checkout", "awaiting_payment", "confirmed", "pickup_in_progress", "active", "return_in_progress", "completed"]),
          sql`(${bookings.status} not in ('pending_checkout','awaiting_payment') or ${bookings.holdExpiresAt} > now())`,
          gt(bookings.endsAt, from),
          sql`${bookings.startsAt} < ${to.toISOString()}::timestamptz`
        )
      ),
    db
      .select({ block: availabilityBlocks })
      .from(availabilityBlocks)
      .innerJoin(vehicles, eq(availabilityBlocks.vehicleId, vehicles.id))
      .where(and(eq(vehicles.partnerId, partnerId), gte(availabilityBlocks.endsAt, from), sql`${availabilityBlocks.startsAt} < ${to.toISOString()}::timestamptz`))
      .orderBy(asc(availabilityBlocks.startsAt)),
  ]);
  return { bookings: booked, blocks: blocks.map((b) => b.block) };
}

export async function listPartnerReviews(partnerId: string) {
  return db
    .select({ review: reviews, make: vehicles.make, model: vehicles.model, customerName: users.fullName })
    .from(reviews)
    .innerJoin(vehicles, eq(reviews.vehicleId, vehicles.id))
    .innerJoin(users, eq(reviews.customerUserId, users.id))
    .where(and(eq(vehicles.partnerId, partnerId), eq(reviews.isPublished, true)))
    .orderBy(desc(reviews.createdAt));
}

export async function listPartnerTeam(partnerId: string) {
  return db
    .select({ id: partnerMembers.id, role: partnerMembers.staffRole, fullName: users.fullName, email: users.email })
    .from(partnerMembers)
    .innerJoin(users, eq(partnerMembers.userId, users.id))
    .where(eq(partnerMembers.partnerId, partnerId));
}

export async function listPartnerPayouts(partnerId: string) {
  return db.select().from(partnerPayouts).where(eq(partnerPayouts.partnerId, partnerId)).orderBy(desc(partnerPayouts.createdAt));
}

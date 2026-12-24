import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { isUuid } from "@/lib/ids";
import {
  additionalCharges,
  adminAuditLogs,
  bookingStatusEvents,
  locationRequests,
  partnerDocuments,
  partnerLedgerEntries,
  partnerPayouts,
  reviews,
  securityDeposits,
  supportCases,
  vehicleDocuments,
  vehicleImages,
  bookingPriceSnapshots,
  bookings,
  disputes,
  partners,
  payments,
  refunds,
  users,
  vehicles,
  type BookingStatus,
  type VehicleStatus,
} from "@/db/schema";

export async function getAdminDashboardMetrics() {
  const [bookingCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      confirmed: sql<number>`count(*) filter (where status in ('confirmed','pickup_in_progress','active','return_in_progress'))`,
      completed: sql<number>`count(*) filter (where status = 'completed')`,
      cancelled: sql<number>`count(*) filter (where status in ('cancelled','expired'))`,
      disputed: sql<number>`count(*) filter (where status = 'disputed')`,
    })
    .from(bookings);

  const [gmvRow] = await db
    .select({ gmv: sql<string>`coalesce(sum(${bookingPriceSnapshots.subtotalPaise} + ${bookingPriceSnapshots.deliveryChargePaise} - ${bookingPriceSnapshots.discountPaise}), 0)` , commission: sql<string>`coalesce(sum(${bookingPriceSnapshots.platformCommissionPaise}), 0)` })
    .from(bookingPriceSnapshots)
    .innerJoin(bookings, eq(bookingPriceSnapshots.bookingId, bookings.id))
    .where(inArray(bookings.status, ["confirmed", "pickup_in_progress", "active", "return_in_progress", "completed"]));

  const [paymentFailures] = await db
    .select({ count: sql<number>`count(*)` })
    .from(payments)
    .where(eq(payments.status, "failed"));

  const [pendingRefunds] = await db
    .select({ count: sql<number>`count(*)`, total: sql<string>`coalesce(sum(${refunds.amountPaise}), 0)` })
    .from(refunds)
    .where(inArray(refunds.status, ["requested", "approved", "processing"]));

  const [partnerCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      approved: sql<number>`count(*) filter (where status = 'approved')`,
      pending: sql<number>`count(*) filter (where status in ('submitted','under_review'))`,
    })
    .from(partners);

  const [vehicleCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      published: sql<number>`count(*) filter (where status = 'published')`,
      pending: sql<number>`count(*) filter (where status in ('submitted','under_review'))`,
    })
    .from(vehicles);

  const [queues] = await db
    .select({
      support: sql<number>`(select count(*) from ${supportCases} where status in ('open','escalated'))::int`,
      payments: sql<number>`(select count(*) from ${payments} where review_status = 'needs_review')::int`,
      deductions: sql<number>`(select count(*) from ${additionalCharges} where review_status = 'disputed')::int`,
      failedRefunds: sql<number>`(select count(*) from ${refunds} where status = 'failed')::int`,
      disputes: sql<number>`(select count(*) from ${disputes} where status in ('open','investigating'))::int`,
      requests: sql<number>`(select count(*) from ${locationRequests} where handled_at is null)::int`,
      deletions: sql<number>`(select count(*) from ${users} where deletion_requested_at is not null and is_active)::int`,
      reports: sql<number>`(select count(*) from ${reviews} where reported_at is not null)::int`,
    })
    .from(sql`(select 1) one`);

  return {
    queues,
    bookings: bookingCounts,
    gmvPaise: Number(gmvRow?.gmv ?? 0),
    commissionPaise: Number(gmvRow?.commission ?? 0),
    paymentFailures: Number(paymentFailures?.count ?? 0),
    pendingRefunds: { count: Number(pendingRefunds?.count ?? 0), totalPaise: Number(pendingRefunds?.total ?? 0) },
    partners: partnerCounts,
    vehicles: vehicleCounts,
  };
}

export async function listPartnersForAdmin() {
  return db.select().from(partners).orderBy(desc(partners.createdAt));
}

export async function getPartnerDetailForAdmin(partnerId: string) {
  if (!isUuid(partnerId)) return null;
  const [partner] = await db.select().from(partners).where(eq(partners.id, partnerId)).limit(1);
  if (!partner) return null;
  const [owner] = await db.select().from(users).where(eq(users.id, partner.ownerUserId)).limit(1);
  const [partnerVehicles, documents] = await Promise.all([
    db.select().from(vehicles).where(eq(vehicles.partnerId, partnerId)),
    db.select().from(partnerDocuments).where(eq(partnerDocuments.partnerId, partnerId)).orderBy(desc(partnerDocuments.createdAt)),
  ]);
  return { partner, owner, vehicles: partnerVehicles, documents };
}

export async function listVehiclesForAdmin(statusFilter?: string) {
  const conditions = statusFilter ? [eq(vehicles.status, statusFilter as VehicleStatus)] : [];
  return db
    .select({ vehicle: vehicles, partnerName: partners.businessName, partnerStatus: partners.status })
    .from(vehicles)
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(vehicles.createdAt));
}

export async function getVehicleDetailForAdmin(vehicleId: string) {
  if (!isUuid(vehicleId)) return null;
  const [row] = await db
    .select({ vehicle: vehicles, partner: partners })
    .from(vehicles)
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .where(eq(vehicles.id, vehicleId))
    .limit(1);
  if (!row) return null;
  const [images, documents] = await Promise.all([
    db.select().from(vehicleImages).where(eq(vehicleImages.vehicleId, vehicleId)).orderBy(asc(vehicleImages.sortOrder)),
    db.select().from(vehicleDocuments).where(eq(vehicleDocuments.vehicleId, vehicleId)).orderBy(desc(vehicleDocuments.createdAt)),
  ]);
  return { ...row, images, documents };
}

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

export async function listBookingsForAdmin(filter: { status?: BookingStatus; q?: string } = {}) {
  const text = filter.q ? like(filter.q) : null;
  return db
    .select({ booking: bookings, vehicle: vehicles, customer: users, partner: partners })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .innerJoin(users, eq(bookings.customerUserId, users.id))
    .where(
      and(
        filter.status ? eq(bookings.status, filter.status) : undefined,
        text ? or(ilike(bookings.reference, text), ilike(users.fullName, text), ilike(users.email, text), ilike(partners.businessName, text)) : undefined
      )
    )
    .orderBy(desc(bookings.createdAt))
    .limit(100);
}

export async function getBookingForAdmin(bookingId: string) {
  if (!isUuid(bookingId)) return null;
  const [row] = await db
    .select({ booking: bookings, vehicle: vehicles, customer: users, partner: partners, price: bookingPriceSnapshots })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .innerJoin(users, eq(bookings.customerUserId, users.id))
    .innerJoin(bookingPriceSnapshots, eq(bookingPriceSnapshots.bookingId, bookings.id))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!row) return null;
  const [events, paymentRows, refundRows] = await Promise.all([
    db.select().from(bookingStatusEvents).where(eq(bookingStatusEvents.bookingId, bookingId)).orderBy(asc(bookingStatusEvents.createdAt)),
    db.select().from(payments).where(eq(payments.bookingId, bookingId)).orderBy(asc(payments.createdAt)),
    db.select().from(refunds).where(eq(refunds.bookingId, bookingId)).orderBy(asc(refunds.createdAt)),
  ]);
  return { ...row, events, payments: paymentRows, refunds: refundRows };
}

export async function listPaymentsForAdmin() {
  return db
    .select({ payment: payments, reference: bookings.reference })
    .from(payments)
    .innerJoin(bookings, eq(payments.bookingId, bookings.id))
    .orderBy(sql`${payments.reviewStatus} = 'needs_review' desc nulls last`, desc(payments.createdAt))
    .limit(100);
}

/** Deductions a customer disputed or hasn't answered, oldest first, with who and what they concern. */
export async function listOpenDeductions() {
  return db
    .select({ charge: additionalCharges, reference: bookings.reference, bookingId: bookings.id, make: vehicles.make, model: vehicles.model, partnerName: partners.businessName, customerName: users.fullName, depositPaise: securityDeposits.amountPaise })
    .from(additionalCharges)
    .innerJoin(bookings, eq(additionalCharges.bookingId, bookings.id))
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .innerJoin(users, eq(bookings.customerUserId, users.id))
    .leftJoin(securityDeposits, eq(securityDeposits.bookingId, bookings.id))
    .where(inArray(additionalCharges.reviewStatus, ["disputed", "alleged"]))
    .orderBy(sql`${additionalCharges.reviewStatus} = 'disputed' desc`, asc(additionalCharges.createdAt));
}

export async function listPartnerBalances() {
  const rows = await db
    .select({ id: partners.id, name: partners.businessName, balancePaise: sql<string>`coalesce(sum(${partnerLedgerEntries.amountPaise}), 0)` })
    .from(partners)
    .leftJoin(partnerLedgerEntries, eq(partnerLedgerEntries.partnerId, partners.id))
    .groupBy(partners.id)
    .orderBy(desc(sql`coalesce(sum(${partnerLedgerEntries.amountPaise}), 0)`));
  return rows.map((r) => ({ ...r, balancePaise: Number(r.balancePaise) }));
}

export async function listPayouts() {
  return db
    .select({ payout: partnerPayouts, partnerName: partners.businessName })
    .from(partnerPayouts)
    .innerJoin(partners, eq(partnerPayouts.partnerId, partners.id))
    .orderBy(desc(partnerPayouts.createdAt))
    .limit(50);
}

export async function listUsersForAdmin(filter: { q?: string; deletion?: boolean }) {
  const text = filter.q ? like(filter.q) : null;
  return db
    .select({ id: users.id, fullName: users.fullName, email: users.email, phone: users.phone, role: users.role, isActive: users.isActive, createdAt: users.createdAt, deletionRequestedAt: users.deletionRequestedAt })
    .from(users)
    .where(and(filter.deletion ? isNotNull(users.deletionRequestedAt) : undefined, text ? or(ilike(users.fullName, text), ilike(users.email, text), ilike(users.phone, text)) : undefined))
    .orderBy(desc(users.createdAt))
    .limit(50);
}

export async function listReviewsForAdmin() {
  return db
    .select({ review: reviews, make: vehicles.make, model: vehicles.model, partnerName: partners.businessName, customerName: users.fullName })
    .from(reviews)
    .innerJoin(vehicles, eq(reviews.vehicleId, vehicles.id))
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .innerJoin(users, eq(reviews.customerUserId, users.id))
    .orderBy(sql`${reviews.reportedAt} desc nulls last`, desc(reviews.createdAt))
    .limit(100);
}

export async function listCasesForAdmin(open: boolean) {
  return db
    .select({ case: supportCases, ownerName: users.fullName, ownerRole: users.role })
    .from(supportCases)
    .innerJoin(users, eq(supportCases.createdByUserId, users.id))
    .where(open ? sql`${supportCases.status} not in ('resolved','closed')` : inArray(supportCases.status, ["resolved", "closed"]))
    .orderBy(sql`${supportCases.status} = 'escalated' desc`, desc(supportCases.priority), asc(supportCases.updatedAt))
    .limit(100);
}

export async function listAdmins() {
  const rows = await db.select({ id: users.id, fullName: users.fullName }).from(users).where(and(inArray(users.role, ["admin", "super_admin"]), eq(users.isActive, true)));
  return rows.map((r) => ({ value: r.id, label: r.fullName }));
}

export async function listLocationRequests(handled: boolean) {
  return db.select().from(locationRequests).where(handled ? isNotNull(locationRequests.handledAt) : isNull(locationRequests.handledAt)).orderBy(desc(locationRequests.createdAt)).limit(200);
}

export async function listPendingRefundsForAdmin() {
  return db
    .select({ refund: refunds, booking: bookings, vehicle: vehicles })
    .from(refunds)
    .innerJoin(bookings, eq(refunds.bookingId, bookings.id))
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .where(inArray(refunds.status, ["failed", "requested", "approved", "processing"]))
    .orderBy(sql`${refunds.status} = 'failed' desc`, asc(refunds.createdAt));
}

export async function listOpenDisputesForAdmin() {
  return db
    .select({ dispute: disputes, booking: bookings, vehicle: vehicles, customer: users })
    .from(disputes)
    .innerJoin(bookings, eq(disputes.bookingId, bookings.id))
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .innerJoin(users, eq(bookings.customerUserId, users.id))
    .where(inArray(disputes.status, ["open", "investigating"]))
    .orderBy(desc(disputes.createdAt));
}

export async function listAuditLogs(limit = 100) {
  return db
    .select({ log: adminAuditLogs, actor: users })
    .from(adminAuditLogs)
    .innerJoin(users, eq(adminAuditLogs.actorUserId, users.id))
    .orderBy(desc(adminAuditLogs.createdAt))
    .limit(limit);
}

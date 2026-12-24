"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, type DbClient } from "@/db";
import {
  adminAuditLogs, bookings, disputes, locationRequests, partnerDocuments, partnerLedgerEntries, partnerPayouts, partners, payments,
  refunds, reviews, securityDeposits, sessions, users, vehicleDocuments, vehicles,
} from "@/db/schema";
import { destroyAllSessions, requireRole } from "@/lib/auth";
import { DOCUMENT_TYPES } from "@/lib/documents";
import { isUuid } from "@/lib/ids";
import { parseIst } from "@/lib/search";
import { transitionBooking } from "@/server/services/bookingStateMachine";
import { requestCancellation } from "@/server/services/cancellation";
import { decideCharge, reconcileDeposit } from "@/server/services/deposits";
import { listingBlocker, partnerBlocker } from "@/server/services/inventory";
import { approvePolicy } from "@/server/services/legal";
import { flushEmails, notify, notifyPartner } from "@/server/services/notifications";
import { reconcileOpenPayments } from "@/server/services/payments";
import { formatPaise } from "@/server/services/pricing";
import { getReadiness } from "@/server/services/readiness";
import { processRefund } from "@/server/services/refunds";
import { businessSchema, getOperations, operationsSchema, saveSetting } from "@/server/services/settings";
import type { ActionResult } from "./auth";
import { attempt, filled, FormError, invalid } from "./shared";

async function audit(client: DbClient, actorUserId: string, action: string, targetType: string, targetId: string, metadata: Record<string, unknown> = {}) {
  await client.insert(adminAuditLogs).values({ actorUserId, action, targetType, targetId, metadata });
}

const requireAdmin = () => requireRole("admin", "super_admin");

function id(value: unknown, what: string): string {
  if (!isUuid(value)) throw new FormError(`${what} not found.`);
  return value;
}

function reasonFrom(formData: FormData) {
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length < 3) throw new FormError("Give a reason.");
  return reason.slice(0, 1000);
}

const finish = () => {
  after(() => flushEmails(10));
  revalidatePath("/admin", "layout");
  return undefined;
};

// ── Partners and documents ──────────────────────────────────────────────────

async function decidePartner(partnerId: string, adminId: string, action: string, values: Partial<typeof partners.$inferInsert>, message: { subject: string; body: string }, metadata = {}) {
  await db.transaction(async (tx) => {
    const [partner] = await tx.update(partners).set({ ...values, updatedAt: new Date() }).where(eq(partners.id, partnerId)).returning({ id: partners.id });
    if (!partner) throw new FormError("Partner not found.");
    await audit(tx, adminId, action, "partner", partnerId, metadata);
    await notifyPartner(tx, partnerId, { template: action, key: String(Date.now()), ...message, href: "/partner/verification", essential: true });
  });
  return finish();
}

export async function approvePartnerAction(partnerId: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    id(partnerId, "Partner");
    const blocker = await partnerBlocker(db, partnerId);
    if (blocker) throw new FormError(blocker);
    return decidePartner(
      partnerId, admin.id, "partner.approve",
      { status: "approved", approvedAt: new Date(), approvedByUserId: admin.id, rejectionReason: null, suspendedAt: null, suspensionReason: null },
      { subject: "Your business is approved", body: "You can now submit vehicles for review." }
    );
  });
}

export async function rejectPartnerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const reason = reasonFrom(formData);
    return decidePartner(id(formData.get("partnerId"), "Partner"), admin.id, "partner.reject", { status: "rejected", rejectionReason: reason }, { subject: "Your application wasn’t approved", body: reason }, { reason });
  });
}

export async function requestPartnerChangesAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const reason = reasonFrom(formData);
    return decidePartner(id(formData.get("partnerId"), "Partner"), admin.id, "partner.request_changes", { status: "changes_required", rejectionReason: reason }, { subject: "Your application needs a change", body: reason }, { reason });
  });
}

export async function suspendPartnerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const reason = reasonFrom(formData);
    return decidePartner(
      id(formData.get("partnerId"), "Partner"), admin.id, "partner.suspend",
      { status: "suspended", suspendedAt: new Date(), suspensionReason: reason },
      { subject: "Your business is suspended", body: `Your listings are hidden. Bookings already confirmed still stand unless we tell you otherwise. Reason: ${reason}` },
      { reason }
    );
  });
}

export async function reviewDocumentAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const documentId = id(formData.get("documentId"), "Document");
    const table = formData.get("owner") === "vehicle" ? vehicleDocuments : partnerDocuments;
    const approve = formData.get("decision") === "approve";
    const [doc] = await db.select({ type: table.documentType }).from(table).where(eq(table.id, documentId)).limit(1);
    if (!doc) throw new FormError("Document not found.");
    const expiry = String(formData.get("expiresOn") ?? "");
    const expiresOn = expiry ? parseIst(`${expiry}T23:59`) : null;
    if (approve && DOCUMENT_TYPES[doc.type]?.expires && !expiresOn) throw new FormError("Enter the expiry date shown on the document.");
    if (approve && expiresOn && expiresOn < new Date()) throw new FormError("That document has already expired.");
    const notes = approve ? null : reasonFrom(formData);
    await db.transaction(async (tx) => {
      await tx.update(table).set({ status: approve ? "approved" : "rejected", reviewedByUserId: admin.id, reviewNotes: notes, expiresOn: expiresOn ?? null, updatedAt: new Date() }).where(eq(table.id, documentId));
      await audit(tx, admin.id, `document.${approve ? "approve" : "reject"}`, "document", documentId, { type: doc.type, notes });
    });
    return finish();
  });
}

// ── Vehicles ────────────────────────────────────────────────────────────────

export async function approveVehicleAction(vehicleId: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    id(vehicleId, "Vehicle");
    const [row] = await db.select({ vehicle: vehicles, partner: partners }).from(vehicles).innerJoin(partners, eq(vehicles.partnerId, partners.id)).where(eq(vehicles.id, vehicleId)).limit(1);
    if (!row) throw new FormError("Vehicle not found.");
    if (row.partner.status !== "approved") throw new FormError("Approve the partner before their vehicles.");
    const blocker = await listingBlocker(db, row.vehicle);
    if (blocker) throw new FormError(blocker);
    await decideVehicle(vehicleId, admin.id, "vehicle.approve", { status: "published", isListed: true, publishedAt: new Date(), reviewedByUserId: admin.id, rejectionReason: null }, "is live on GOibex");
    return finish();
  });
}

async function decideVehicle(vehicleId: string, adminId: string, action: string, values: Partial<typeof vehicles.$inferInsert>, outcome: string, reason?: string) {
  await db.transaction(async (tx) => {
    const [v] = await tx.update(vehicles).set({ ...values, updatedAt: new Date() }).where(eq(vehicles.id, vehicleId)).returning();
    if (!v) throw new FormError("Vehicle not found.");
    await audit(tx, adminId, action, "vehicle", vehicleId, reason ? { reason } : {});
    await notifyPartner(tx, v.partnerId, { template: action, key: `${v.id}:${Date.now()}`, subject: `${v.make} ${v.model} ${outcome}`, body: reason ?? "Travellers can now find it.", href: `/partner/vehicles/${v.id}`, essential: true });
  });
}

export async function rejectVehicleAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const reason = reasonFrom(formData);
    await decideVehicle(id(formData.get("vehicleId"), "Vehicle"), admin.id, "vehicle.reject", { status: "rejected", isListed: false, rejectionReason: reason, reviewedByUserId: admin.id }, "needs changes", reason);
    return finish();
  });
}

export async function suspendVehicleAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const reason = reasonFrom(formData);
    await decideVehicle(id(formData.get("vehicleId"), "Vehicle"), admin.id, "vehicle.suspend", { status: "suspended", isListed: false, rejectionReason: reason }, "is suspended", reason);
    return finish();
  });
}

// ── Bookings, disputes and money ────────────────────────────────────────────

export async function adminCancelBookingAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const bookingId = id(formData.get("bookingId"), "Booking");
    const reason = reasonFrom(formData);
    const { refundAmountPaise } = await requestCancellation({ bookingId, actorUserId: admin.id, actorRole: admin.role, reason });
    await audit(db, admin.id, "booking.cancel", "booking", bookingId, { reason, refundAmountPaise });
    return finish();
  });
}

const resolveDisputeSchema = z.object({
  resolutionNotes: z.string().trim().min(5, "Add a note explaining the decision").max(2000),
  outcome: z.enum(["completed", "refund_pending"], "Choose an outcome"),
  refundAmountRupees: z.coerce.number().min(0).optional(),
});

export async function resolveDisputeAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = resolveDisputeSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { outcome, resolutionNotes } = parsed.data;
  return attempt(async () => {
    const disputeId = id(formData.get("disputeId"), "Dispute");
    const refundPaise = outcome === "refund_pending" ? Math.round((parsed.data.refundAmountRupees ?? 0) * 100) : 0;
    if (outcome === "refund_pending" && refundPaise <= 0) throw new FormError("Enter how much to refund.");

    await db.transaction(async (tx) => {
      const [dispute] = await tx.select().from(disputes).where(eq(disputes.id, disputeId)).limit(1).for("update");
      if (!dispute) throw new FormError("Dispute not found.");
      if (["resolved", "rejected"].includes(dispute.status)) throw new FormError("This dispute is already closed.");
      const [row] = await tx.select({ booking: bookings, partnerId: vehicles.partnerId }).from(bookings).innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id)).where(eq(bookings.id, dispute.bookingId)).limit(1);

      if (refundPaise > 0) {
        const [payment] = await tx.select().from(payments).where(and(eq(payments.bookingId, dispute.bookingId), inArray(payments.status, ["captured", "partially_refunded"]))).limit(1).for("update");
        if (!payment) throw new FormError("There is no payment left to refund on this booking.");
        const [{ given }] = await tx.select({ given: sql<string>`coalesce(sum(${refunds.amountPaise}), 0)` }).from(refunds).where(and(eq(refunds.paymentId, payment.id), ne(refunds.status, "rejected"), ne(refunds.kind, "deposit")));
        const [deposit] = await tx.select({ amountPaise: securityDeposits.amountPaise }).from(securityDeposits).where(eq(securityDeposits.bookingId, dispute.bookingId)).limit(1);
        // The deposit has its own refund, so only the rental side can be given back here.
        const left = payment.amountPaise - Number(given) - (deposit?.amountPaise ?? 0);
        if (refundPaise > left) throw new FormError(`At most ${formatPaise(Math.max(0, left))} of the rental can be refunded. The deposit is settled separately.`);
        await tx.insert(refunds).values({ bookingId: dispute.bookingId, paymentId: payment.id, kind: "dispute", amountPaise: refundPaise, reason: `Dispute decision: ${resolutionNotes}`, status: "requested", requestedByUserId: admin.id, approvedByUserId: admin.id });
        await tx.insert(partnerLedgerEntries).values({ partnerId: row.partnerId, bookingId: dispute.bookingId, type: "refund_debit", amountPaise: -refundPaise, description: `Booking ${row.booking.reference} — refund after dispute` });
      }
      await tx.update(disputes).set({ status: "resolved", resolutionNotes, resolvedByUserId: admin.id, resolvedAt: new Date(), updatedAt: new Date() }).where(eq(disputes.id, disputeId));
      // A problem reported during a rental doesn't stop the rental, so there may be nothing to move.
      if (row.booking.status === "disputed") {
        await transitionBooking(tx, { bookingId: dispute.bookingId, to: outcome, actorUserId: admin.id, actorRole: admin.role, reason: `Dispute resolved: ${resolutionNotes}` });
      }
      await reconcileDeposit(tx, dispute.bookingId);
      await audit(tx, admin.id, "dispute.resolve", "dispute", disputeId, { outcome, refundPaise });
      const message = { template: "dispute.resolved", key: disputeId, subject: `Decision on your report for ${row.booking.reference}`, body: resolutionNotes, essential: true };
      await notify(tx, { ...message, userId: row.booking.customerUserId, href: `/account/bookings/${dispute.bookingId}` });
      await notifyPartner(tx, row.partnerId, { ...message, href: `/partner/bookings/${dispute.bookingId}` });
    });
    return finish();
  });
}

export async function processRefundAction(refundId: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    id(refundId, "Refund");
    const status = await processRefund(refundId, admin.id);
    await audit(db, admin.id, "refund.process", "refund", refundId, { status });
    return finish();
  });
}

export async function decideChargeAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const chargeId = id(formData.get("chargeId"), "Charge");
    const rupees = Number(formData.get("approvedRupees"));
    if (formData.get("approvedRupees") === "" || !Number.isFinite(rupees)) throw new FormError("Enter the amount to approve. Use 0 to refuse it.");
    const note = reasonFrom(formData);
    await decideCharge(db, { chargeId, adminId: admin.id, approvedPaise: Math.round(rupees * 100), note });
    await audit(db, admin.id, "deposit.decide", "charge", chargeId, { approvedRupees: rupees, note });
    return finish();
  });
}

export async function resolvePaymentReviewAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const paymentId = id(formData.get("paymentId"), "Payment");
    const note = reasonFrom(formData);
    await db.update(payments).set({ reviewStatus: "resolved", reviewNote: sql`coalesce(${payments.reviewNote}, '') || ${`\nResolved: ${note}`}`, updatedAt: new Date() }).where(eq(payments.id, paymentId));
    await audit(db, admin.id, "payment.review", "payment", paymentId, { note });
    return finish();
  });
}

export async function reconcilePaymentsAction(): Promise<ActionResult<{ checked: number; recovered: number }>> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const result = await reconcileOpenPayments();
    await audit(db, admin.id, "payments.reconcile", "payments", "all", result);
    finish();
    return result;
  });
}

/** Records a transfer already made at the bank. GOibex does not move this money itself. */
export async function recordPayoutAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireRole("super_admin");
  return attempt(async () => {
    const partnerId = id(formData.get("partnerId"), "Partner");
    const amountPaise = Math.round(Number(formData.get("amountRupees")) * 100);
    const reference = String(formData.get("reference") ?? "").trim();
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new FormError("Enter the amount you transferred.");
    if (reference.length < 4) throw new FormError("Enter the bank transfer reference.");
    await db.transaction(async (tx) => {
      await tx.select({ id: partners.id }).from(partners).where(eq(partners.id, partnerId)).for("update");
      const [{ balance }] = await tx.select({ balance: sql<string>`coalesce(sum(${partnerLedgerEntries.amountPaise}), 0)` }).from(partnerLedgerEntries).where(eq(partnerLedgerEntries.partnerId, partnerId));
      if (amountPaise > Number(balance)) throw new FormError(`This partner’s balance is ${formatPaise(Number(balance))}.`);
      const [duplicate] = await tx.select({ id: partnerPayouts.id }).from(partnerPayouts).where(and(eq(partnerPayouts.partnerId, partnerId), eq(partnerPayouts.reference, reference))).limit(1);
      if (duplicate) throw new FormError("A payout with that reference is already recorded.");
      const now = new Date();
      const [payout] = await tx.insert(partnerPayouts).values({ partnerId, amountPaise, status: "paid", reference, createdByUserId: admin.id, processedAt: now, periodStart: now, periodEnd: now }).returning({ id: partnerPayouts.id });
      await tx.insert(partnerLedgerEntries).values({ partnerId, type: "payout_debit", amountPaise: -amountPaise, description: `Payout, bank reference ${reference}` });
      await audit(tx, admin.id, "payout.record", "payout", payout.id, { partnerId, amountPaise, reference });
      await notifyPartner(tx, partnerId, { template: "payout.recorded", key: payout.id, subject: `Payout of ${formatPaise(amountPaise)} recorded`, body: `Bank reference ${reference}.`, href: "/partner/earnings" });
    });
    return finish();
  });
}

// ── Reviews, users, requests ────────────────────────────────────────────────

export async function moderateReviewAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const reviewId = id(formData.get("reviewId"), "Review");
    const publish = formData.get("decision") === "keep";
    const note = reasonFrom(formData);
    await db.transaction(async (tx) => {
      await tx.update(reviews).set({ isPublished: publish, moderationNote: note, reportedAt: null }).where(eq(reviews.id, reviewId));
      await audit(tx, admin.id, publish ? "review.keep" : "review.hide", "review", reviewId, { note });
    });
    return finish();
  });
}

export async function setUserActiveAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    const userId = id(formData.get("userId"), "User");
    const active = formData.get("active") === "true";
    const reason = reasonFrom(formData);
    if (userId === admin.id) throw new FormError("You can’t change your own account here.");
    const [target] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
    if (!target) throw new FormError("User not found.");
    if (target.role === "super_admin" || (target.role === "admin" && admin.role !== "super_admin")) throw new FormError("Only a super admin can change an admin’s account.");
    await db.transaction(async (tx) => {
      await tx.update(users).set({ isActive: active, updatedAt: new Date() }).where(eq(users.id, userId));
      if (!active) await tx.delete(sessions).where(eq(sessions.userId, userId));
      await audit(tx, admin.id, active ? "user.restore" : "user.block", "user", userId, { reason });
    });
    return finish();
  });
}

/**
 * Carries out a deletion request: removes what identifies the person and keeps the booking and
 * payment rows, which accounts and disputes still need.
 */
export async function anonymiseUserAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireRole("super_admin");
  return attempt(async () => {
    const userId = id(formData.get("userId"), "User");
    if (formData.get("confirm") !== "DELETE") throw new FormError("Type DELETE to confirm.");
    await db.transaction(async (tx) => {
      const [target] = await tx.select().from(users).where(eq(users.id, userId)).limit(1).for("update");
      if (!target?.deletionRequestedAt) throw new FormError("This person hasn’t asked for deletion.");
      if (target.role !== "customer") throw new FormError("Close the partner business or admin access first.");
      const [open] = await tx.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.customerUserId, userId), notInArray(bookings.status, ["completed", "cancelled", "expired", "refunded", "partially_refunded", "no_show", "payment_failed"]))).limit(1);
      if (open) throw new FormError("They still have an open booking, refund or dispute.");
      const [deposit] = await tx.select({ id: securityDeposits.id }).from(securityDeposits).innerJoin(bookings, eq(securityDeposits.bookingId, bookings.id)).where(and(eq(bookings.customerUserId, userId), notInArray(securityDeposits.status, ["refunded", "partially_refunded", "fully_deducted"]))).limit(1);
      if (deposit) throw new FormError("A deposit is still being settled.");
      await tx.update(users).set({ email: `deleted-${userId}@deleted.invalid`, fullName: "Deleted user", phone: null, passwordHash: "deleted", isActive: false, updatedAt: new Date() }).where(eq(users.id, userId));
      await tx.execute(sql`delete from customer_profiles where user_id = ${userId}`);
      await tx.execute(sql`delete from notifications where user_id = ${userId}`);
      await tx.execute(sql`delete from auth_tokens where user_id = ${userId}`);
      await tx.update(bookings).set({ driverFullName: "Deleted", driverPhone: "Deleted", driverLicenceNumber: "Deleted", deliveryAddress: null }).where(eq(bookings.customerUserId, userId));
      await audit(tx, admin.id, "user.anonymise", "user", userId);
    });
    await destroyAllSessions(userId);
    return finish();
  });
}

export async function markRequestHandledAction(requestId: string): Promise<ActionResult> {
  const admin = await requireAdmin();
  return attempt(async () => {
    await db.update(locationRequests).set({ handledAt: new Date() }).where(eq(locationRequests.id, id(requestId, "Request")));
    await audit(db, admin.id, "location_request.handled", "location_request", requestId);
    return finish();
  });
}

// ── Settings and policies ───────────────────────────────────────────────────

export async function saveBusinessAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireRole("super_admin");
  const parsed = businessSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return invalid(parsed.error);
  await saveSetting("business", parsed.data, admin.id);
  await audit(db, admin.id, "settings.business", "settings", "business", { fields: Object.keys(parsed.data).filter((k) => parsed.data[k as keyof typeof parsed.data]) });
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function saveOperationsAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireRole("super_admin");
  const known = (name: string) => formData.getAll(name).map(String).filter((t) => t in DOCUMENT_TYPES);
  const current = await getOperations();
  const parsed = operationsSchema.safeParse({
    bookingsEnabled: formData.get("bookingsEnabled") === "on",
    holdMinutes: formData.get("holdMinutes") ?? current.holdMinutes,
    photoMinimum: Object.fromEntries(["motorcycle", "scooter", "car", "suv"].map((c) => [c, formData.get(`photos_${c}`)])),
    requiredPartnerDocuments: known("partnerDocuments"),
    requiredVehicleDocuments: known("vehicleDocuments"),
  });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.bookingsEnabled && !current.bookingsEnabled) {
    const failing = (await getReadiness()).filter((c) => c.blocking && !c.ok);
    if (failing.length > 0) return { ok: false, error: `Bookings can’t be switched on yet. ${failing.length} launch ${failing.length === 1 ? "check is" : "checks are"} still open.` };
  }
  await saveSetting("operations", parsed.data, admin.id);
  await audit(db, admin.id, "settings.operations", "settings", "operations", parsed.data);
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function approvePolicyAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireRole("super_admin");
  const parsed = z
    .object({
      slug: z.string(),
      body: z.string().trim().min(200, "The policy text looks too short"),
      reviewedBy: z.string().trim().min(3, "Name the lawyer or firm who reviewed this text").max(200),
      changeNote: z.string().trim().min(3, "Say what changed").max(500),
      confirm: z.literal("on", "Confirm that this exact text was reviewed"),
    })
    .safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  const result = await attempt(async () => {
    await approvePolicy({ ...parsed.data, adminId: admin.id });
    return undefined;
  });
  revalidatePath("/", "layout");
  return result;
}

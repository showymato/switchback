import { and, eq, inArray, ne } from "drizzle-orm";
import type { DbClient, Tx } from "@/db";
import {
  additionalCharges,
  bookings,
  inspections,
  partnerLedgerEntries,
  payments,
  refunds,
  securityDeposits,
  vehicles,
  type DepositStatus,
} from "@/db/schema";
import { CHARGE_CATEGORIES } from "@/lib/deposit";
import { formatPaise } from "./pricing";
import { notify, notifyAdmins, notifyPartner } from "./notifications";

export class DepositError extends Error {}

/** Bookings whose vehicle is back (or never left), so the deposit can be settled. */
const RELEASABLE = ["completed", "refund_pending", "partially_refunded", "refunded", "cancelled", "no_show"];

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

export function depositPosition(input: {
  depositPaise: number;
  charges: { reviewStatus: string; amountPaise: number; approvedAmountPaise: number | null }[];
  refundedPaise: number;
}) {
  const open = input.charges.filter((c) => c.reviewStatus === "alleged" || c.reviewStatus === "disputed");
  const decided = input.charges.filter((c) => c.reviewStatus === "confirmed" || c.reviewStatus === "resolved");
  const underReviewPaise = sum(open.map((c) => c.amountPaise));
  const deductedPaise = sum(decided.map((c) => c.approvedAmountPaise ?? 0));
  return {
    underReviewPaise,
    deductedPaise,
    /** Part nobody is arguing about, not yet put forward for refund. */
    releasePaise: Math.max(0, input.depositPaise - underReviewPaise - deductedPaise - input.refundedPaise),
    hasDispute: open.some((c) => c.reviewStatus === "disputed"),
    hasOpen: open.length > 0,
  };
}

/**
 * Brings the deposit in line with the booking, its charges and its refunds. Anything nobody
 * disputes is queued for refund straight away; only the contested part waits. Safe to call as
 * often as you like: it only ever queues the difference.
 */
export async function reconcileDeposit(tx: Tx, bookingId: string): Promise<void> {
  const [deposit] = await tx.select().from(securityDeposits).where(eq(securityDeposits.bookingId, bookingId)).limit(1).for("update");
  if (!deposit) return;
  const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  const charges = await tx.select().from(additionalCharges).where(eq(additionalCharges.bookingId, bookingId));
  const all = await tx.select().from(refunds).where(and(eq(refunds.bookingId, bookingId), ne(refunds.status, "rejected")));

  const setStatus = async (status: DepositStatus) => {
    const settled = ["refunded", "partially_refunded", "fully_deducted"].includes(status);
    await tx
      .update(securityDeposits)
      .set({ status, updatedAt: new Date(), settledAt: settled ? (deposit.settledAt ?? new Date()) : null })
      .where(eq(securityDeposits.id, deposit.id));
  };

  // A cancellation returns rental and deposit together in one refund.
  const cancellation = all.find((r) => r.kind === "cancellation");
  if (cancellation) {
    return setStatus(cancellation.status === "completed" ? "refunded" : cancellation.status === "failed" ? "refund_failed" : "refund_processing");
  }

  if (!RELEASABLE.includes(booking.status)) {
    const [returned] = await tx
      .select({ id: inspections.id })
      .from(inspections)
      .where(and(eq(inspections.bookingId, bookingId), eq(inspections.type, "return")))
      .limit(1);
    if (!returned) return setStatus(booking.status === "return_in_progress" ? "return_inspection" : "held");
  }

  const own = all.filter((r) => r.kind === "deposit");
  const position = depositPosition({ depositPaise: deposit.amountPaise, charges, refundedPaise: sum(own.map((r) => r.amountPaise)) });

  if (position.releasePaise > 0) {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.bookingId, bookingId), inArray(payments.status, ["captured", "partially_refunded"])))
      .limit(1);
    if (!payment) throw new DepositError("No captured payment to refund this deposit against.");
    await tx.insert(refunds).values({
      bookingId,
      paymentId: payment.id,
      kind: "deposit",
      amountPaise: position.releasePaise,
      reason: position.hasOpen ? "Undisputed part of the security deposit" : "Security deposit",
      status: "requested",
    });
    await notify(tx, {
      userId: booking.customerUserId,
      template: "deposit.release",
      key: `${bookingId}:${own.length}`,
      subject: `${formatPaise(position.releasePaise)} of your deposit is on its way back`,
      body: `We’ve queued a refund for booking ${booking.reference}. You can follow it from the booking page.`,
      href: `/account/bookings/${bookingId}`,
      essential: true,
    });
  }

  if (position.hasDispute) return setStatus("disputed");
  if (position.hasOpen) return setStatus("deduction_proposed");
  if (own.some((r) => r.status === "failed")) return setStatus("refund_failed");
  if (position.releasePaise > 0 || own.some((r) => r.status !== "completed")) return setStatus("refund_processing");
  if (own.length === 0) return setStatus("fully_deducted");
  return setStatus(position.deductedPaise > 0 ? "partially_refunded" : "refunded");
}

async function creditPartner(tx: Tx, bookingId: string, amountPaise: number, category: keyof typeof CHARGE_CATEGORIES) {
  if (amountPaise <= 0) return;
  const [row] = await tx
    .select({ partnerId: vehicles.partnerId, reference: bookings.reference })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  await tx.insert(partnerLedgerEntries).values({
    partnerId: row.partnerId,
    bookingId,
    type: "deduction_credit",
    amountPaise,
    description: `Booking ${row.reference} — approved deposit deduction: ${CHARGE_CATEGORIES[category].label}`,
  });
}

async function lockOpenCharge(tx: Tx, chargeId: string) {
  const [found] = await tx.select({ bookingId: additionalCharges.bookingId }).from(additionalCharges).where(eq(additionalCharges.id, chargeId)).limit(1);
  if (!found) throw new DepositError("That charge no longer exists.");
  // Same lock order as reconcileDeposit, so two decisions at once queue up instead of deadlocking.
  await tx.select({ id: securityDeposits.id }).from(securityDeposits).where(eq(securityDeposits.bookingId, found.bookingId)).for("update");
  const [charge] = await tx.select().from(additionalCharges).where(eq(additionalCharges.id, chargeId)).limit(1).for("update");
  return charge;
}

export async function respondToCharge(db: DbClient, input: { chargeId: string; userId: string; accept: boolean; note?: string }) {
  await db.transaction(async (tx) => {
    const charge = await lockOpenCharge(tx, input.chargeId);
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, charge.bookingId)).limit(1);
    if (booking.customerUserId !== input.userId) throw new DepositError("That charge no longer exists.");
    if (charge.reviewStatus !== "alleged") throw new DepositError("You have already answered this charge.");
    if (!input.accept && (input.note ?? "").trim().length < 10) throw new DepositError("Tell us what’s wrong with this charge, in a sentence or two.");

    await tx
      .update(additionalCharges)
      .set({
        reviewStatus: input.accept ? "confirmed" : "disputed",
        approvedAmountPaise: input.accept ? charge.amountPaise : null,
        customerNote: input.note?.trim() || null,
        respondedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(additionalCharges.id, charge.id));
    if (input.accept) await creditPartner(tx, charge.bookingId, charge.amountPaise, charge.category);
    else
      await notifyAdmins(tx, {
        template: "deposit.disputed",
        key: charge.id,
        subject: `Deposit deduction disputed on ${booking.reference}`,
        body: `${CHARGE_CATEGORIES[charge.category].label}, ${formatPaise(charge.amountPaise)}. The customer says: ${input.note}`,
        href: "/admin/deposits",
      });
    await reconcileDeposit(tx, charge.bookingId);
  });
}

/** An admin's ruling: anything from nothing up to the amount the partner asked for. */
export async function decideCharge(db: DbClient, input: { chargeId: string; adminId: string; approvedPaise: number; note: string }) {
  await db.transaction(async (tx) => {
    const charge = await lockOpenCharge(tx, input.chargeId);
    if (charge.reviewStatus !== "alleged" && charge.reviewStatus !== "disputed") throw new DepositError("This charge has already been decided.");
    if (!Number.isInteger(input.approvedPaise) || input.approvedPaise < 0 || input.approvedPaise > charge.amountPaise) {
      throw new DepositError(`Approve between ₹0 and ${formatPaise(charge.amountPaise)}.`);
    }
    await tx
      .update(additionalCharges)
      .set({ reviewStatus: "resolved", approvedAmountPaise: input.approvedPaise, resolutionNotes: input.note, reviewedByUserId: input.adminId, updatedAt: new Date() })
      .where(eq(additionalCharges.id, charge.id));
    await creditPartner(tx, charge.bookingId, input.approvedPaise, charge.category);

    const [row] = await tx
      .select({ customer: bookings.customerUserId, reference: bookings.reference, partnerId: vehicles.partnerId })
      .from(bookings)
      .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
      .where(eq(bookings.id, charge.bookingId))
      .limit(1);
    const message = {
      template: "deposit.decided",
      key: charge.id,
      subject: `Decision on a deposit deduction for ${row.reference}`,
      body: `${CHARGE_CATEGORIES[charge.category].label}: ${formatPaise(input.approvedPaise)} approved of ${formatPaise(charge.amountPaise)} asked. ${input.note}`,
      essential: true,
    };
    await notify(tx, { ...message, userId: row.customer, href: `/account/bookings/${charge.bookingId}` });
    await notifyPartner(tx, row.partnerId, { ...message, href: `/partner/bookings/${charge.bookingId}` });
    await reconcileDeposit(tx, charge.bookingId);
  });
}

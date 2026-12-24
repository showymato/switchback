import { and, eq, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { bookings, payments, paymentEvents, refunds } from "@/db/schema";
import { getPaymentProvider, type ProviderRefund } from "./paymentProvider";
import { transitionBooking } from "./bookingStateMachine";
import { reconcileDeposit } from "./deposits";
import { notify, notifyAdmins } from "./notifications";
import { formatPaise } from "./pricing";

export class RefundError extends Error {}

/**
 * Sends one refund. Three steps on purpose: claim it, call the provider with no database lock
 * held, then record the answer. If the process dies in the middle, a retry repeats the same
 * idempotency key, so the customer can't be paid twice.
 */
export async function processRefund(refundId: string, approvedByUserId?: string) {
  const claimed = await db.transaction(async (tx) => {
    const [refund] = await tx.select().from(refunds).where(eq(refunds.id, refundId)).limit(1).for("update");
    if (!refund) throw new RefundError("Refund not found.");
    if (refund.status === "completed" || refund.status === "rejected") return null;
    const [payment] = await tx.select().from(payments).where(eq(payments.id, refund.paymentId)).limit(1);
    if (!payment?.providerPaymentId) throw new RefundError("The payment behind this refund was never captured.");
    await tx
      .update(refunds)
      .set({ status: "processing", attempts: sql`${refunds.attempts} + 1`, approvedByUserId: approvedByUserId ?? refund.approvedByUserId, updatedAt: new Date() })
      .where(eq(refunds.id, refundId));
    return { refund, payment };
  });
  if (!claimed) return "completed" as const;

  const { refund, payment } = claimed;
  const provider = getPaymentProvider();
  if (provider.isSandbox !== payment.isSandbox) {
    await recordRefundResult(refundId, { providerRefundId: null, status: "failed", reason: "This payment was made in a different payment mode." });
    throw new RefundError("This payment was made in a different payment mode, so it can’t be refunded here.");
  }
  // A request that timed out must repeat its key. One the provider definitely failed needs a new
  // key, or the provider would just return the same failure again.
  const idempotencyKey = refund.status === "failed" && refund.providerRefundId ? `${refundId}-${refund.providerRefundId}` : refundId;
  let result: ProviderRefund;
  try {
    result = refund.providerRefundId && refund.status !== "failed"
      ? await provider.getRefund(payment.providerPaymentId!, refund.providerRefundId)
      : await provider.refund({ paymentId: payment.providerPaymentId!, amountPaise: refund.amountPaise, idempotencyKey });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Unknown error";
    await recordRefundResult(refundId, { providerRefundId: refund.providerRefundId, status: "failed", reason });
    throw new RefundError(`The refund didn’t go through: ${reason}. You can try again safely.`);
  }
  await recordRefundResult(refundId, result);
  return result.status;
}

export async function recordRefundResult(
  refundId: string,
  result: { providerRefundId: string | null; status: ProviderRefund["status"]; reason?: string; eventId?: string }
) {
  await db.transaction(async (tx) => {
    const [refund] = await tx.select().from(refunds).where(eq(refunds.id, refundId)).limit(1).for("update");
    // A late "failed" or "pending" notice must not undo money that has already arrived.
    if (!refund || refund.status === "completed") return;
    await tx
      .update(refunds)
      .set({
        status: result.status,
        providerRefundId: result.providerRefundId ?? refund.providerRefundId,
        failureReason: result.status === "failed" ? (result.reason ?? "The payment provider reported a failure") : null,
        completedAt: result.status === "completed" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(refunds.id, refundId));
    await tx
      .insert(paymentEvents)
      .values({
        paymentId: refund.paymentId,
        type: result.status === "completed" ? "refund_processed" : result.status === "failed" ? "refund_failed" : "refund_initiated",
        providerEventId: result.eventId,
        payload: { refundId, providerRefundId: result.providerRefundId, reason: result.reason ?? null },
        signatureVerified: true,
      })
      .onConflictDoNothing({ target: paymentEvents.providerEventId });

    if (result.status === "completed") await settleCompletedRefund(tx, refund);
    if (result.status === "failed") {
      await notifyAdmins(tx, {
        template: "refund.failed",
        key: `${refundId}:${refund.attempts}`,
        subject: "A refund failed",
        body: `${formatPaise(refund.amountPaise)} could not be sent. ${result.reason ?? ""}`,
        href: "/admin/refunds",
      });
    }
    await reconcileDeposit(tx, refund.bookingId);
  });
}

async function settleCompletedRefund(tx: Tx, refund: typeof refunds.$inferSelect) {
  const [payment] = await tx.select().from(payments).where(eq(payments.id, refund.paymentId)).limit(1).for("update");
  const [{ total }] = await tx
    .select({ total: sql<string>`coalesce(sum(${refunds.amountPaise}), 0)` })
    .from(refunds)
    .where(and(eq(refunds.paymentId, refund.paymentId), eq(refunds.status, "completed")));
  const fullyRefunded = Number(total) >= payment.amountPaise;
  await tx
    .update(payments)
    .set({ status: fullyRefunded ? "refunded" : "partially_refunded", updatedAt: new Date() })
    .where(eq(payments.id, payment.id));

  const [booking] = await tx.select().from(bookings).where(eq(bookings.id, refund.bookingId)).limit(1);
  // Deposit refunds leave the booking "completed"; only cancellations and disputes were waiting on money.
  if (booking.status === "refund_pending" && (refund.kind === "cancellation" || refund.kind === "dispute")) {
    await transitionBooking(tx, { bookingId: booking.id, to: fullyRefunded ? "refunded" : "partially_refunded", actorRole: "system", reason: "Refund completed" });
  }
  await notify(tx, {
    userId: booking.customerUserId,
    template: "refund.completed",
    key: refund.id,
    subject: `${formatPaise(refund.amountPaise)} refunded`,
    body: `Your refund for booking ${booking.reference} has been sent to the payment method you used. Your bank decides how quickly it shows up.`,
    href: `/account/bookings/${booking.id}`,
    essential: true,
  });
}

/** A refund notice from the provider's webhook. Refunds made outside GOibex are only logged. */
export async function recordProviderRefundEvent(providerRefundId: string, status: "completed" | "failed", eventId: string) {
  const [refund] = await db.select({ id: refunds.id }).from(refunds).where(eq(refunds.providerRefundId, providerRefundId)).limit(1);
  if (!refund) {
    console.error("[refunds] notice for a refund GOibex doesn't know", providerRefundId);
    return;
  }
  await recordRefundResult(refund.id, { providerRefundId, status, eventId });
}

/** Finds out what became of refunds the provider was still working on. New ones wait for an admin. */
export async function retryPendingRefunds() {
  const rows = await db.select({ id: refunds.id }).from(refunds).where(eq(refunds.status, "processing")).limit(50);
  let settled = 0;
  for (const { id } of rows) {
    try {
      if ((await processRefund(id)) === "completed") settled++;
    } catch (err) {
      console.error("[refunds] follow-up failed", err);
    }
  }
  return { checked: rows.length, settled };
}

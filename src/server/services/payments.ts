import { and, desc, eq, gt, inArray, lt, ne } from "drizzle-orm";
import { db, type Tx } from "@/db";
import {
  analyticsEvents,
  bookingPriceSnapshots,
  bookings,
  partnerLedgerEntries,
  paymentEvents,
  payments,
  refunds,
  securityDeposits,
  vehicles,
  type Booking,
} from "@/db/schema";
import { transitionBooking } from "./bookingStateMachine";
import { getPaymentProvider } from "./paymentProvider";
import { isPostgresExclusionViolation, releaseExpiredHolds } from "./availability";
import { notify, notifyAdmins, notifyPartner } from "./notifications";
import { formatPaise } from "./pricing";

export class PaymentError extends Error {}

const PAYABLE = ["pending_checkout", "awaiting_payment", "payment_failed"];

/**
 * Reserves the calendar first, then talks to the provider with no lock held. Pressing "pay"
 * again, or refreshing, reuses the open order instead of creating a second one.
 */
export async function createOrderForBooking(bookingId: string, customerUserId: string) {
  const provider = getPaymentProvider();

  const { booking, amountPaise, open } = await db.transaction(async (tx) => {
    const [booking] = await tx
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.customerUserId, customerUserId)))
      .limit(1)
      .for("update");
    if (!booking) throw new PaymentError("Booking not found.");
    if (!PAYABLE.includes(booking.status)) {
      throw new PaymentError(`Booking is "${booking.status}" and cannot start checkout.`);
    }
    if (!booking.holdExpiresAt || booking.holdExpiresAt.getTime() < Date.now()) {
      throw new PaymentError("Your hold on this vehicle has expired. Please search again.");
    }

    const [snapshot] = await tx
      .select()
      .from(bookingPriceSnapshots)
      .where(eq(bookingPriceSnapshots.bookingId, bookingId))
      .orderBy(bookingPriceSnapshots.createdAt)
      .limit(1);
    if (!snapshot) throw new PaymentError("Price snapshot missing for this booking.");

    if (booking.status !== "awaiting_payment") {
      // A failed payment frees the vehicle's calendar, so a retry has to claim it again before
      // an order is created. The exclusion constraint rejects it if someone else booked.
      await releaseExpiredHolds(tx, booking.vehicleId);
      try {
        await transitionBooking(tx, {
          bookingId,
          to: "awaiting_payment",
          actorUserId: customerUserId,
          actorRole: "customer",
          reason: booking.status === "payment_failed" ? "Payment retried" : "Payment order created",
        });
      } catch (err) {
        if (isPostgresExclusionViolation(err)) {
          throw new PaymentError("Someone else reserved this vehicle after your payment failed. Please choose different dates.");
        }
        throw err;
      }
    }
    const [open] = await tx
      .select()
      .from(payments)
      .where(and(eq(payments.bookingId, bookingId), eq(payments.status, "created"), eq(payments.isSandbox, provider.isSandbox)))
      .orderBy(desc(payments.createdAt))
      .limit(1);
    return { booking, amountPaise: snapshot.totalPayablePaise, open };
  });

  const result = (orderId: string) => ({
    orderId,
    amountPaise,
    currency: "INR",
    isSandbox: provider.isSandbox,
    keyId: provider.isSandbox ? null : (process.env.RAZORPAY_KEY_ID ?? null),
    reference: booking.reference,
  });
  if (open) return result(open.providerOrderId);

  let order;
  try {
    order = await provider.createOrder({ amountPaise, receipt: booking.reference });
  } catch (err) {
    console.error("[payments] order creation failed", err);
    throw new PaymentError("We couldn’t reach the payment provider. Nothing was charged. Please try again.");
  }

  await db.transaction(async (tx) => {
    const [payment] = await tx
      .insert(payments)
      .values({ bookingId, provider: "razorpay", providerOrderId: order.orderId, status: "created", amountPaise: order.amountPaise, isSandbox: order.isSandbox })
      .returning();
    await tx.insert(paymentEvents).values({
      paymentId: payment.id,
      type: "order_created",
      payload: { orderId: order.orderId, amountPaise: order.amountPaise, isSandbox: order.isSandbox },
      signatureVerified: true,
    });
  });
  return result(order.orderId);
}

/** Money arrived that can't be matched to a rental: return it, and put it in front of a person. */
async function flagMismatch(tx: Tx, payment: typeof payments.$inferSelect, booking: Booking, note: string, refundPaise: number) {
  await tx.update(payments).set({ reviewStatus: "needs_review", reviewNote: note }).where(eq(payments.id, payment.id));
  await tx.insert(refunds).values({
    bookingId: booking.id,
    paymentId: payment.id,
    kind: "payment_mismatch",
    amountPaise: refundPaise,
    reason: note,
    status: "requested",
  });
  await notifyAdmins(tx, {
    template: "payment.mismatch",
    key: payment.id,
    subject: `Payment needs review: ${booking.reference}`,
    body: note,
    href: "/admin/payments",
  });
  await notify(tx, {
    userId: booking.customerUserId,
    template: "payment.mismatch",
    key: payment.id,
    subject: "We’re returning your payment",
    body: `We received ${formatPaise(refundPaise)} for ${booking.reference}, but couldn’t confirm the rental with it. A full refund of that payment is queued.`,
    href: `/account/bookings/${booking.id}`,
    essential: true,
  });
}

/**
 * The only way a booking becomes confirmed. Idempotent on providerEventId, and on the payment
 * itself: a replayed webhook, the browser callback and the reconciliation job can all report the
 * same payment and it is only ever credited once.
 */
export async function confirmPaymentCaptured(input: {
  providerOrderId: string;
  providerPaymentId: string;
  providerEventId: string;
  rawVerifiedPayload: unknown;
  /** Amount the provider says it captured. */
  amountPaise?: number;
}) {
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.providerOrderId, input.providerOrderId)).limit(1).for("update");
    if (!payment) throw new PaymentError("Payment not found for this order.");

    const [logged] = await tx
      .insert(paymentEvents)
      .values({
        paymentId: payment.id,
        type: "payment_captured",
        providerEventId: input.providerEventId,
        payload: input.rawVerifiedPayload as object,
        signatureVerified: true,
      })
      .onConflictDoNothing({ target: paymentEvents.providerEventId })
      .returning({ id: paymentEvents.id });
    if (!logged || !["created", "authorized", "failed"].includes(payment.status)) return { alreadyProcessed: true as const };

    const capturedPaise = input.amountPaise ?? payment.amountPaise;
    await tx
      .update(payments)
      .set({ status: "captured", providerPaymentId: input.providerPaymentId, failureReason: null, updatedAt: new Date() })
      .where(eq(payments.id, payment.id));

    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, payment.bookingId)).limit(1).for("update");
    if (!booking) throw new PaymentError("Booking not found for this payment.");

    if (capturedPaise !== payment.amountPaise) {
      await flagMismatch(tx, payment, booking, `The provider captured ${formatPaise(capturedPaise)} but the booking total is ${formatPaise(payment.amountPaise)}.`, capturedPaise);
      return { alreadyProcessed: false as const };
    }

    const recoverable = ["awaiting_payment", "payment_failed", "expired", "pending_checkout"].includes(booking.status) && booking.startsAt > new Date();
    let confirmed = false;
    if (recoverable) {
      const late = booking.status !== "awaiting_payment";
      if (late) await releaseExpiredHolds(tx, booking.vehicleId);
      try {
        // Savepoint: if the slot was taken meanwhile, only this step is undone.
        await tx.transaction(async (inner) => {
          if (booking.status === "pending_checkout") {
            await transitionBooking(inner, { bookingId: booking.id, to: "awaiting_payment", actorRole: "system", reason: "Payment received" });
          }
          await transitionBooking(inner, {
            bookingId: booking.id,
            to: "confirmed",
            actorRole: "system",
            reason: late ? "Payment captured late; the vehicle was still free" : "Payment captured",
          });
        });
        confirmed = true;
      } catch (err) {
        if (!isPostgresExclusionViolation(err)) throw err;
      }
    }
    if (!confirmed) {
      const [other] = await tx
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.bookingId, booking.id), ne(payments.id, payment.id), inArray(payments.status, ["captured", "partially_refunded", "refunded"])))
        .limit(1);
      const why = other
        ? "This booking had already been paid for, so this second payment is being returned."
        : booking.status === "cancelled"
          ? "The payment arrived after the booking was cancelled."
          : "The payment arrived after the hold ended and the vehicle is no longer free.";
      await flagMismatch(tx, payment, booking, why, capturedPaise);
      return { alreadyProcessed: false as const };
    }

    const [snapshot] = await tx.select().from(bookingPriceSnapshots).where(eq(bookingPriceSnapshots.bookingId, booking.id)).limit(1);
    const [vehicle] = await tx.select().from(vehicles).where(eq(vehicles.id, booking.vehicleId)).limit(1);
    if (!snapshot || !vehicle) throw new PaymentError("Booking details are incomplete.");

    await tx.insert(partnerLedgerEntries).values([
      {
        partnerId: vehicle.partnerId,
        bookingId: booking.id,
        type: "booking_credit",
        amountPaise: snapshot.subtotalPaise + snapshot.deliveryChargePaise - snapshot.discountPaise,
        description: `Booking ${booking.reference} — gross rental revenue`,
      },
      {
        partnerId: vehicle.partnerId,
        bookingId: booking.id,
        type: "commission_debit",
        amountPaise: -snapshot.platformCommissionPaise,
        description: `Booking ${booking.reference} — platform commission`,
      },
    ]);
    if (snapshot.depositPaise > 0) {
      await tx.insert(securityDeposits).values({ bookingId: booking.id, amountPaise: snapshot.depositPaise }).onConflictDoNothing();
    }

    await tx.insert(analyticsEvents).values({ name: "booking_paid", category: vehicle.category });

    const name = `${vehicle.make} ${vehicle.model}`;
    await notify(tx, {
      userId: booking.customerUserId,
      template: "booking.confirmed",
      key: booking.id,
      subject: `You’re booked: ${name}`,
      body: `Booking ${booking.reference} is confirmed. ${formatPaise(payment.amountPaise)} received, including a refundable deposit of ${formatPaise(snapshot.depositPaise)}. Bring your original driving licence to pickup.`,
      href: `/account/bookings/${booking.id}`,
      essential: true,
    });
    await notifyPartner(tx, vehicle.partnerId, {
      template: "booking.confirmed",
      key: booking.id,
      subject: `New booking: ${name}`,
      body: `${booking.reference} is paid and confirmed. Open it to see the pickup time and driver.`,
      href: `/partner/bookings/${booking.id}`,
      essential: true,
    });
    return { alreadyProcessed: false as const };
  });
}

export async function markPaymentFailed(input: { providerOrderId: string; providerEventId: string; reason: string }) {
  return db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.providerOrderId, input.providerOrderId)).limit(1).for("update");
    if (!payment) throw new PaymentError("Payment not found for this order.");

    const [logged] = await tx
      .insert(paymentEvents)
      .values({ paymentId: payment.id, type: "payment_failed", providerEventId: input.providerEventId, payload: { reason: input.reason }, signatureVerified: true })
      .onConflictDoNothing({ target: paymentEvents.providerEventId })
      .returning({ id: paymentEvents.id });
    // One order can see a failed attempt and then a successful one, and the notices can arrive in
    // either order. Money that was captured stays captured.
    if (!logged || !["created", "authorized"].includes(payment.status)) return { alreadyProcessed: true as const };

    await tx.update(payments).set({ status: "failed", failureReason: input.reason, updatedAt: new Date() }).where(eq(payments.id, payment.id));

    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, payment.bookingId)).limit(1);
    if (booking && booking.status === "awaiting_payment") {
      await transitionBooking(tx, { bookingId: booking.id, to: "payment_failed", actorRole: "system", reason: input.reason });
    }
    return { alreadyProcessed: false as const };
  });
}

/** Asks the provider about one order, for when a webhook or browser callback never arrived. */
export async function reconcileOrder(providerOrderId: string) {
  const provider = getPaymentProvider();
  if (provider.isSandbox) return "pending" as const;
  const captured = (await provider.listOrderPayments(providerOrderId)).find((p) => p.status === "captured");
  if (!captured) return "pending" as const;
  await confirmPaymentCaptured({
    providerOrderId,
    providerPaymentId: captured.paymentId,
    providerEventId: `reconcile_${captured.paymentId}`,
    amountPaise: captured.amountPaise,
    rawVerifiedPayload: { source: "provider_api", ...captured },
  });
  return "captured" as const;
}

export async function reconcileOpenPayments() {
  const rows = await db
    .select({ orderId: payments.providerOrderId })
    .from(payments)
    .where(
      and(
        inArray(payments.status, ["created", "failed"]),
        eq(payments.isSandbox, false),
        lt(payments.createdAt, new Date(Date.now() - 5 * 60_000)),
        gt(payments.createdAt, new Date(Date.now() - 3 * 86_400_000))
      )
    )
    .limit(50);
  let recovered = 0;
  for (const { orderId } of rows) {
    try {
      if ((await reconcileOrder(orderId)) === "captured") recovered++;
    } catch (err) {
      console.error("[payments] reconciliation failed for an order", err);
    }
  }
  return { checked: rows.length, recovered };
}

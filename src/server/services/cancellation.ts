import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookingPriceSnapshots, bookings, partnerLedgerEntries, payments, refunds, vehicles } from "@/db/schema";
import type { UserRole } from "@/db/schema";
import { transitionBooking } from "./bookingStateMachine";
import { reconcileDeposit } from "./deposits";
import { notify, notifyPartner } from "./notifications";
import { formatPaise } from "./pricing";

export class CancellationError extends Error {}

const NO_SHOW_GRACE_MS = 2 * 60 * 60 * 1000;

const CANCELLABLE_STATUSES = [
  "pending_checkout",
  "awaiting_payment",
  "payment_failed",
  "pending_partner_confirmation",
  "confirmed",
];

export interface CancellationPolicy {
  freeCancellationHours: number;
  partialRefundPercent: number;
  partialRefundCutoffHours: number;
}

/** Share of the rental fee returned when a customer cancels. Boundaries count in the customer's favour. */
export function rentalRefundPercent(policy: CancellationPolicy, pickupAt: Date, now: Date): number {
  const hours = (pickupAt.getTime() - now.getTime()) / 3_600_000;
  if (hours >= policy.freeCancellationHours) return 100;
  if (hours >= policy.partialRefundCutoffHours) return policy.partialRefundPercent;
  return 0;
}

/**
 * Cancellation policy (pre-pickup only — see docs/compliance-register.md, this is a
 * draft platform policy pending legal review): the security deposit is always fully
 * refundable since the vehicle was never used; the rental fee follows the
 * cancellationPolicy snapshotted on the booking at checkout time, keyed off hours
 * remaining until pickup.
 */
export async function requestCancellation(input: {
  bookingId: string;
  actorUserId: string;
  actorRole: UserRole;
  reason: string;
  /** Set when the canceller works for the rental partner. The caller must have checked that. */
  partnerId?: string;
}) {
  return db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1).for("update");
    if (!booking) throw new CancellationError("Booking not found.");

    const [vehicle] = await tx.select().from(vehicles).where(eq(vehicles.id, booking.vehicleId)).limit(1);
    const isAdmin = input.actorRole === "admin" || input.actorRole === "super_admin";
    const byPartner = input.partnerId !== undefined && vehicle.partnerId === input.partnerId;
    if (booking.customerUserId !== input.actorUserId && !isAdmin && !byPartner) {
      throw new CancellationError("You can only cancel your own bookings.");
    }
    // The customer kept their side, so everything they paid goes back whatever the clock says.
    const notCustomersChoice = byPartner || isAdmin;
    if (!CANCELLABLE_STATUSES.includes(booking.status)) {
      throw new CancellationError(`A booking that is "${booking.status}" can no longer be cancelled this way.`);
    }

    const [snapshot] = await tx
      .select()
      .from(bookingPriceSnapshots)
      .where(eq(bookingPriceSnapshots.bookingId, booking.id))
      .limit(1);

    const [payment] = await tx
      .select()
      .from(payments)
      // The captured one, not the newest: a later failed attempt must not hide money we hold.
      .where(and(eq(payments.bookingId, booking.id), eq(payments.status, "captured")))
      .limit(1);

    const hasCapturedPayment = Boolean(payment);

    if (!hasCapturedPayment || !snapshot) {
      await tx
        .update(bookings)
        .set({ cancellationReason: input.reason, cancelledAt: new Date(), cancelledByUserId: input.actorUserId })
        .where(eq(bookings.id, booking.id));
      await transitionBooking(tx, {
        bookingId: booking.id,
        to: "cancelled",
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        reason: "No captured payment to refund",
      });
      return { refundAmountPaise: 0 };
    }

    // Only paid bookings go through the refund steps; unpaid ones cancel directly above.
    await transitionBooking(tx, {
      bookingId: booking.id,
      to: "cancellation_requested",
      actorUserId: input.actorUserId,
      actorRole: input.actorRole,
      reason: input.reason,
    });

    const refundPercent = notCustomersChoice ? 100 : rentalRefundPercent(snapshot.cancellationPolicy, booking.startsAt, new Date());

    const refundableRentalPaise = snapshot.subtotalPaise + snapshot.deliveryChargePaise - snapshot.discountPaise + snapshot.taxPaise;
    const rentalRefundPaise = Math.round((refundableRentalPaise * refundPercent) / 100);
    const depositRefundPaise = snapshot.depositPaise;
    const refundAmountPaise = Math.min(rentalRefundPaise + depositRefundPaise, payment.amountPaise);

    await tx
      .update(bookings)
      .set({ cancellationReason: input.reason, cancelledAt: new Date(), cancelledByUserId: input.actorUserId })
      .where(eq(bookings.id, booking.id));

    if (refundAmountPaise > 0) {
      await tx.insert(refunds).values({
        bookingId: booking.id,
        paymentId: payment.id,
        kind: "cancellation",
        amountPaise: refundAmountPaise,
        reason: `Cancellation (${refundPercent}% rental refund + full deposit): ${input.reason}`,
        status: "requested",
        requestedByUserId: input.actorUserId,
      });

      if (rentalRefundPaise > 0) {
        await tx.insert(partnerLedgerEntries).values({
          partnerId: vehicle.partnerId,
          bookingId: booking.id,
          type: "refund_debit",
          amountPaise: -Math.min(rentalRefundPaise, snapshot.partnerPayoutPaise),
          description: `Booking ${booking.reference} cancellation — rental portion refunded to customer`,
        });
      }

      await transitionBooking(tx, {
        bookingId: booking.id,
        to: "refund_pending",
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        reason: "Refund owed on cancellation",
      });
    } else {
      await transitionBooking(tx, {
        bookingId: booking.id,
        to: "cancelled",
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        reason: "Outside refund window — no refund owed",
      });
    }

    await reconcileDeposit(tx, booking.id);
    const message = {
      template: "booking.cancelled",
      key: booking.id,
      subject: `Booking ${booking.reference} was cancelled`,
      essential: true,
    };
    const who = byPartner ? "The rental partner couldn’t provide the vehicle, so the booking was cancelled." : isAdmin ? "GOibex cancelled this booking." : "Your booking is cancelled.";
    await notify(tx, {
      ...message,
      userId: booking.customerUserId,
      body: `${who} ${refundAmountPaise > 0 ? `${formatPaise(refundAmountPaise)} will be refunded to the way you paid.` : "Nothing is due back under the terms you accepted."}`,
      href: `/account/bookings/${booking.id}`,
    });
    await notifyPartner(tx, vehicle.partnerId, { ...message, body: `The dates are free again. Reason given: ${input.reason}`, href: `/partner/bookings/${booking.id}` });
    return { refundAmountPaise };
  });
}

/** The customer never came. Rental follows the under-6-hours term; the deposit goes back in full. */
export async function markNoShow(input: { bookingId: string; partnerId: string; actorUserId: string; actorRole: UserRole }) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ booking: bookings, partnerId: vehicles.partnerId })
      .from(bookings)
      .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
      .where(eq(bookings.id, input.bookingId))
      .limit(1);
    if (!row || row.partnerId !== input.partnerId) throw new CancellationError("Booking not found.");
    if (row.booking.status !== "confirmed") throw new CancellationError("Only a confirmed booking can be marked as a no-show.");
    if (Date.now() < row.booking.startsAt.getTime() + NO_SHOW_GRACE_MS) {
      throw new CancellationError("Wait at least 2 hours after the pickup time, and try calling the driver first.");
    }
    await transitionBooking(tx, { bookingId: input.bookingId, to: "no_show", actorUserId: input.actorUserId, actorRole: input.actorRole, reason: "Customer did not arrive for pickup" });
    await reconcileDeposit(tx, input.bookingId);
    await notify(tx, {
      userId: row.booking.customerUserId,
      template: "booking.no_show",
      key: input.bookingId,
      subject: `You were marked as not arriving for ${row.booking.reference}`,
      body: "Your security deposit is being refunded in full. If you did turn up, tell us from the booking page and we’ll look into it.",
      href: `/account/bookings/${input.bookingId}`,
      essential: true,
    });
  });
}

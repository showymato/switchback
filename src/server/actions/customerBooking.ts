"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bookings, disputes, inspections, reviews, vehicles } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { REVIEW_ASPECTS } from "@/lib/reviews";
import { transitionBooking } from "@/server/services/bookingStateMachine";
import { requestCancellation } from "@/server/services/cancellation";
import { respondToCharge } from "@/server/services/deposits";
import { flushEmails, notifyAdmins, notifyPartner } from "@/server/services/notifications";
import type { ActionResult } from "./auth";
import { attempt, filled, FormError, invalid } from "./shared";

async function ownBooking(bookingId: unknown) {
  const user = await requireUser();
  const [booking] = isUuid(bookingId) ? await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1) : [];
  if (!booking || booking.customerUserId !== user.id) throw new FormError("Booking not found.");
  return { user, booking };
}

const refresh = (bookingId: string) => {
  after(() => flushEmails(10));
  revalidatePath(`/account/bookings/${bookingId}`);
  return undefined;
};

export async function cancelBookingAction(bookingId: string, reason: string): Promise<ActionResult<{ refundAmountPaise: number }>> {
  return attempt(async () => {
    const { user } = await ownBooking(bookingId);
    // Always as the customer: an admin cancelling their own trip gets the customer terms too.
    const result = await requestCancellation({ bookingId, actorUserId: user.id, actorRole: "customer", reason: reason.trim().slice(0, 500) || "Cancelled by customer" });
    refresh(bookingId);
    return result;
  });
}

const score = z.coerce.number().int().min(1).max(5);
const reviewSchema = z.object({
  rating: z.coerce.number("Choose a rating from 1 to 5").int().min(1).max(5),
  comment: z.string().trim().max(2000).optional(),
});

export async function submitReviewAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = reviewSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  return attempt(async () => {
    const { user, booking } = await ownBooking(formData.get("bookingId"));
    if (booking.status !== "completed") throw new FormError("You can only review a completed booking.");
    const aspects: Record<string, number> = {};
    for (const { key } of REVIEW_ASPECTS) {
      const value = score.safeParse(formData.get(`aspect_${key}`) || undefined);
      if (value.success) aspects[key] = value.data;
    }
    const values = { rating: parsed.data.rating, comment: parsed.data.comment ?? null, aspects };
    // Editing never republishes a review that a moderator hid.
    await db
      .insert(reviews)
      .values({ bookingId: booking.id, vehicleId: booking.vehicleId, customerUserId: user.id, ...values })
      .onConflictDoUpdate({ target: reviews.bookingId, set: values });
    return refresh(booking.id);
  });
}

export async function raiseDisputeAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const summary = String(formData.get("summary") ?? "").trim();
  if (summary.length < 10) return { ok: false, error: "Describe the problem in a bit more detail." };
  return attempt(async () => {
    const { user, booking } = await ownBooking(formData.get("bookingId"));
    if (!["confirmed", "pickup_in_progress", "active", "return_in_progress", "completed"].includes(booking.status)) {
      throw new FormError("You can report a problem once a booking is confirmed.");
    }
    await db.transaction(async (tx) => {
      await tx.select({ id: bookings.id }).from(bookings).where(eq(bookings.id, booking.id)).for("update");
      const [open] = await tx.select({ id: disputes.id }).from(disputes).where(and(eq(disputes.bookingId, booking.id), inArray(disputes.status, ["open", "investigating"]))).limit(1);
      if (open) throw new FormError("You already have an open report for this booking.");
      const [dispute] = await tx.insert(disputes).values({ bookingId: booking.id, raisedByUserId: user.id, summary: summary.slice(0, 4000) }).returning({ id: disputes.id });
      // During a rental the vehicle still has to come back and be inspected, so the booking keeps its status.
      if (booking.status === "completed") {
        await transitionBooking(tx, { bookingId: booking.id, to: "disputed", actorUserId: user.id, actorRole: "customer", reason: "Problem reported" });
      }
      const [vehicle] = await tx.select({ partnerId: vehicles.partnerId }).from(vehicles).where(eq(vehicles.id, booking.vehicleId)).limit(1);
      const message = { template: "dispute.opened", key: dispute.id, subject: `Problem reported on ${booking.reference}`, body: summary.slice(0, 500), essential: true };
      await notifyAdmins(tx, { ...message, href: "/admin/disputes" });
      await notifyPartner(tx, vehicle.partnerId, { ...message, href: `/partner/bookings/${booking.id}` });
    });
    return refresh(booking.id);
  });
}

export async function acknowledgeInspectionAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { booking } = await ownBooking(formData.get("bookingId"));
    const inspectionId = formData.get("inspectionId");
    if (!isUuid(inspectionId)) throw new FormError("Inspection not found.");
    const comment = String(formData.get("comment") ?? "").trim().slice(0, 1000);
    const [row] = await db
      .update(inspections)
      .set({ customerAcknowledgedAt: new Date(), customerComment: comment || null })
      .where(and(eq(inspections.id, inspectionId), eq(inspections.bookingId, booking.id), isNull(inspections.customerAcknowledgedAt)))
      .returning({ id: inspections.id });
    if (!row) throw new FormError("You have already confirmed this record.");
    return refresh(booking.id);
  });
}

export async function respondToChargeAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  return attempt(async () => {
    const { user, booking } = await ownBooking(formData.get("bookingId"));
    const chargeId = formData.get("chargeId");
    if (!isUuid(chargeId)) throw new FormError("Charge not found.");
    await respondToCharge(db, { chargeId, userId: user.id, accept: formData.get("decision") === "accept", note: String(formData.get("note") ?? "").slice(0, 2000) });
    return refresh(booking.id);
  });
}

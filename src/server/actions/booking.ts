"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { CHECKOUT_POLICIES } from "@/content/legal";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { parseIst } from "@/lib/search";
import { createBookingHold } from "@/server/services/booking";
import { currentDocuments } from "@/server/services/legal";
import { createOrderForBooking } from "@/server/services/payments";
import { track } from "@/server/services/analytics";
import { takeAttempt, TOO_MANY } from "@/server/services/rateLimit";
import { BOOKINGS_CLOSED_MESSAGE, getBookingGate } from "@/server/services/readiness";
import type { ActionResult } from "./auth";
import { attempt, filled, FormError, invalid, phoneField } from "./shared";

const checkoutSchema = z.object({
  vehicleSlug: z.string().min(1).max(200),
  startsAt: z.string("Choose a pickup date and time").min(1),
  endsAt: z.string("Choose a return date and time").min(1),
  pickupMethod: z.enum(["partner_counter", "hotel_delivery", "airport_pickup"]),
  deliveryAddress: z.string().trim().min(8, "Enter the full address").max(400).optional(),
  driverFullName: z.string("Enter the driver’s full name").trim().min(2, "Enter the driver’s full name").max(120),
  driverPhone: phoneField,
  driverLicenceNumber: z.string("Enter the driving licence number").trim().min(4, "Enter a valid driving licence number").max(40),
  acceptTerms: z.literal("on", "Please read and accept the terms to continue"),
});

const STATEMENT =
  "I have read and accept the terms and conditions, rental agreement, cancellation, refund, security deposit, damage, late return, and fuel and mileage policies, and the privacy policy. The driver holds a valid licence for this vehicle.";

export async function startCheckoutAction(
  _prev: ActionResult<{ bookingId: string }> | null,
  formData: FormData
): Promise<ActionResult<{ bookingId: string }>> {
  const user = await requireUser();
  const parsed = checkoutSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;

  const result = await attempt(async () => {
    if (!(await getBookingGate()).open) throw new FormError(BOOKINGS_CLOSED_MESSAGE);
    if (!(await takeAttempt(`hold:${user.id}`, 20, 3600))) throw new FormError(TOO_MANY);
    // The form sends wall-clock times. Every pickup is in Himachal, so they are read as IST.
    const startsAt = parseIst(d.startsAt);
    const endsAt = parseIst(d.endsAt);
    if (!startsAt || !endsAt) throw new FormError("Choose a valid pickup and return date.");
    return createBookingHold({
      ...d,
      customerUserId: user.id,
      startsAt,
      endsAt,
      acceptance: { documents: await currentDocuments(CHECKOUT_POLICIES), statement: STATEMENT },
    });
  });
  if (!result.ok) return result;
  track("booking_started");
  redirect(`/checkout/${result.data.bookingId}`);
}

export async function createPaymentOrderAction(bookingId: string) {
  const user = await requireUser();
  return attempt(async () => {
    if (!isUuid(bookingId)) throw new FormError("Booking not found.");
    if (!(await getBookingGate()).open) throw new FormError(BOOKINGS_CLOSED_MESSAGE);
    return createOrderForBooking(bookingId, user.id);
  });
}

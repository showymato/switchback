import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { bookings, payments } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { sameOrigin } from "@/lib/origin";
import { getPaymentProvider } from "@/server/services/paymentProvider";
import { reconcileOrder } from "@/server/services/payments";

const schema = z.object({
  razorpay_order_id: z.string().max(100),
  razorpay_payment_id: z.string().max(100),
  razorpay_signature: z.string().max(200),
});

/**
 * Called by the checkout page when Razorpay's window reports success. The browser is not proof:
 * the signature is checked, and then Razorpay itself is asked whether the money was captured.
 * If it isn't captured yet, the webhook or the scheduled job confirms the booking later.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = parsed.data;

  const provider = getPaymentProvider();
  if (provider.isSandbox || !provider.verifyCheckoutSignature({ orderId, paymentId, signature })) {
    return NextResponse.json({ error: "We couldn’t verify that payment." }, { status: 400 });
  }
  const [owned] = await db
    .select({ id: payments.id })
    .from(payments)
    .innerJoin(bookings, eq(payments.bookingId, bookings.id))
    .where(and(eq(payments.providerOrderId, orderId), eq(bookings.customerUserId, user.id)))
    .limit(1);
  if (!owned) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  try {
    return NextResponse.json({ status: await reconcileOrder(orderId) });
  } catch (err) {
    console.error("[payments] verification lookup failed", err);
    return NextResponse.json({ status: "pending" });
  }
}

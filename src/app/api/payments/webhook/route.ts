import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getPaymentProvider, PaymentsUnavailableError } from "@/server/services/paymentProvider";
import { confirmPaymentCaptured, markPaymentFailed, PaymentError } from "@/server/services/payments";
import { recordProviderRefundEvent } from "@/server/services/refunds";

const eventSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment: z.object({ entity: z.object({ id: z.string(), order_id: z.string().nullish(), amount: z.number(), error_description: z.string().nullish() }) }).optional(),
    refund: z.object({ entity: z.object({ id: z.string() }) }).optional(),
  }),
});

/**
 * Razorpay's server-to-server notices. A bad signature is refused. Notices we understand but
 * can't apply are logged and acknowledged; unexpected errors return 500 so Razorpay retries.
 */
export async function POST(request: Request) {
  let provider;
  try {
    provider = getPaymentProvider();
  } catch (err) {
    if (err instanceof PaymentsUnavailableError) return NextResponse.json({ error: "Not available" }, { status: 503 });
    throw err;
  }
  if (provider.isSandbox) return NextResponse.json({ error: "Not available" }, { status: 404 });

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  if (!signature || !provider.verifyWebhookSignature({ rawBody, signature })) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let json: unknown = null;
  try {
    json = JSON.parse(rawBody);
  } catch {}
  const parsed = eventSchema.safeParse(json);
  // Signed by Razorpay, just not an event we use.
  if (!parsed.success) return NextResponse.json({ received: true });
  const { event, payload } = parsed.data;
  const eventId = request.headers.get("x-razorpay-event-id") ?? crypto.createHash("sha256").update(rawBody).digest("hex");
  const payment = payload.payment?.entity;

  try {
    if (event === "payment.captured" && payment?.order_id) {
      await confirmPaymentCaptured({
        providerOrderId: payment.order_id,
        providerPaymentId: payment.id,
        providerEventId: eventId,
        amountPaise: payment.amount,
        // Only what we need: the full notice also carries the payer's contact and card details.
        rawVerifiedPayload: { event, paymentId: payment.id, orderId: payment.order_id, amountPaise: payment.amount },
      });
    } else if (event === "payment.failed" && payment?.order_id) {
      await markPaymentFailed({ providerOrderId: payment.order_id, providerEventId: eventId, reason: payment.error_description?.slice(0, 300) || "The payment didn’t go through" });
    } else if ((event === "refund.processed" || event === "refund.failed") && payload.refund) {
      await recordProviderRefundEvent(payload.refund.entity.id, event === "refund.processed" ? "completed" : "failed", eventId);
    }
  } catch (err) {
    if (!(err instanceof PaymentError)) throw err;
    console.error("[webhook] acknowledged but not applied:", err.message);
  }
  return NextResponse.json({ received: true });
}

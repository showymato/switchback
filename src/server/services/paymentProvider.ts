import crypto from "crypto";
import { isProduction } from "@/lib/env";

export interface CreatedOrder {
  orderId: string;
  amountPaise: number;
  currency: string;
  isSandbox: boolean;
}

/** What the provider itself says happened, as opposed to what a browser or our own rows claim. */
export interface ProviderPayment {
  paymentId: string;
  orderId: string;
  amountPaise: number;
  status: "captured" | "failed" | "pending";
}

export interface ProviderRefund {
  providerRefundId: string;
  status: "completed" | "processing" | "failed";
}

export interface PaymentProvider {
  listOrderPayments(orderId: string): Promise<ProviderPayment[]>;
  /** Safe to repeat with the same key: a retry can never pay twice. */
  refund(input: { paymentId: string; amountPaise: number; idempotencyKey: string }): Promise<ProviderRefund>;
  getRefund(paymentId: string, providerRefundId: string): Promise<ProviderRefund>;
  readonly isSandbox: boolean;
  createOrder(input: { amountPaise: number; receipt: string }): Promise<CreatedOrder>;
  verifyCheckoutSignature(input: { orderId: string; paymentId: string; signature: string }): boolean;
  verifyWebhookSignature(input: { rawBody: string; signature: string }): boolean;
}

/** timingSafeEqual throws on a length mismatch; a malformed signature is just invalid. */
function signaturesMatch(expected: string, received: string) {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function hmacHex(secret: string, payload: string) {
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Talks to the real Razorpay API. Only constructed when RAZORPAY_KEY_ID /
 * RAZORPAY_KEY_SECRET are present — see getPaymentProvider() below. Razorpay's standard
 * marketplace/route split-settlement product requires its own onboarding and KYC that
 * this project has not gone through; this adapter creates plain orders against the
 * platform's own account. Partner payout remains an internal ledger entry + manual/
 * future payout run, not an automatic Razorpay Route transfer. See
 * docs/compliance-register.md.
 */
class RazorpayProvider implements PaymentProvider {
  readonly isSandbox = false;
  private keyId: string;
  private keySecret: string;
  private webhookSecret: string;

  constructor(keyId: string, keySecret: string, webhookSecret: string) {
    this.keyId = keyId;
    this.keySecret = keySecret;
    this.webhookSecret = webhookSecret;
  }

  async createOrder(input: { amountPaise: number; receipt: string }): Promise<CreatedOrder> {
    const order = await this.call<{ id: string }>("/orders", {
      body: { amount: input.amountPaise, currency: "INR", receipt: input.receipt },
    });
    return { orderId: order.id, amountPaise: input.amountPaise, currency: "INR", isSandbox: false };
  }

  private async call<T>(path: string, init?: { body: unknown; idempotencyKey?: string }): Promise<T> {
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: init ? "POST" : "GET",
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64")}`,
        ...(init ? { "Content-Type": "application/json" } : {}),
        ...(init?.idempotencyKey ? { "X-Refund-Idempotency": init.idempotencyKey } : {}),
      },
      body: init ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as (T & { error?: { description?: string } }) | null;
    if (!res.ok || !json) throw new Error(json?.error?.description ?? `Razorpay answered ${res.status}`);
    return json;
  }

  async listOrderPayments(orderId: string): Promise<ProviderPayment[]> {
    const { items } = await this.call<{ items: { id: string; order_id: string; amount: number; status: string }[] }>(
      `/orders/${encodeURIComponent(orderId)}/payments`
    );
    return items.map((p) => ({
      paymentId: p.id,
      orderId: p.order_id,
      amountPaise: p.amount,
      // A refunded payment was captured first; "authorized" money has not been taken yet.
      status: p.status === "captured" || p.status === "refunded" ? "captured" : p.status === "failed" ? "failed" : "pending",
    }));
  }

  private toRefund(r: { id: string; status: string }): ProviderRefund {
    return { providerRefundId: r.id, status: r.status === "processed" ? "completed" : r.status === "failed" ? "failed" : "processing" };
  }

  async refund(input: { paymentId: string; amountPaise: number; idempotencyKey: string }) {
    return this.toRefund(
      await this.call(`/payments/${encodeURIComponent(input.paymentId)}/refund`, {
        body: { amount: input.amountPaise, speed: "normal", notes: { goibex_refund_id: input.idempotencyKey.slice(0, 36) } },
        idempotencyKey: input.idempotencyKey,
      })
    );
  }

  async getRefund(paymentId: string, providerRefundId: string) {
    return this.toRefund(await this.call(`/payments/${encodeURIComponent(paymentId)}/refunds/${encodeURIComponent(providerRefundId)}`));
  }

  verifyCheckoutSignature(input: { orderId: string; paymentId: string; signature: string }): boolean {
    const expected = hmacHex(this.keySecret, `${input.orderId}|${input.paymentId}`);
    return signaturesMatch(expected, input.signature);
  }

  verifyWebhookSignature(input: { rawBody: string; signature: string }): boolean {
    const expected = hmacHex(this.webhookSecret, input.rawBody);
    return signaturesMatch(expected, input.signature);
  }
}

/**
 * No real money moves through this path. It exists so the full booking → checkout →
 * "payment" → confirmation journey can be built and tested end to end before a live
 * Razorpay account exists. Nothing here simulates a *real* captured payment — the
 * sandbox order id and signature are internally generated and only ever checked
 * against themselves. See README "Payments" for what's needed to go live.
 */
class SandboxProvider implements PaymentProvider {
  readonly isSandbox = true;
  private secret = process.env.AUTH_SECRET ?? "sandbox-only-secret";

  async createOrder(input: { amountPaise: number; receipt: string }): Promise<CreatedOrder> {
    const orderId = `sandbox_order_${input.receipt}_${Date.now()}`;
    return { orderId, amountPaise: input.amountPaise, currency: "INR", isSandbox: true };
  }

  verifyCheckoutSignature(input: { orderId: string; paymentId: string; signature: string }): boolean {
    const expected = hmacHex(this.secret, `${input.orderId}|${input.paymentId}`);
    return signaturesMatch(expected, input.signature);
  }

  async listOrderPayments(): Promise<ProviderPayment[]> {
    return [];
  }

  async refund(input: { paymentId: string; amountPaise: number; idempotencyKey: string }): Promise<ProviderRefund> {
    return { providerRefundId: `sandbox_refund_${input.idempotencyKey}`, status: "completed" };
  }

  async getRefund(_paymentId: string, providerRefundId: string): Promise<ProviderRefund> {
    return { providerRefundId, status: "completed" };
  }

  verifyWebhookSignature(input: { rawBody: string; signature: string }): boolean {
    const expected = hmacHex(this.secret, input.rawBody);
    return signaturesMatch(expected, input.signature);
  }

  signCheckout(orderId: string, paymentId: string) {
    return hmacHex(this.secret, `${orderId}|${paymentId}`);
  }
}

export class PaymentsUnavailableError extends Error {
  constructor() {
    super("Online payment isn’t available yet.");
  }
}

let cached: PaymentProvider | null = null;

export function getPaymentProvider(): PaymentProvider {
  if (cached) return cached;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (keyId && keySecret && webhookSecret) {
    cached = new RazorpayProvider(keyId, keySecret, webhookSecret);
  } else {
    // A simulated payment must never confirm a booking on the live site.
    if (isProduction()) throw new PaymentsUnavailableError();
    cached = new SandboxProvider();
  }
  return cached;
}

export function getSandboxProvider(): SandboxProvider | null {
  if (isProduction()) return null;
  const provider = getPaymentProvider();
  return provider instanceof SandboxProvider ? provider : null;
}

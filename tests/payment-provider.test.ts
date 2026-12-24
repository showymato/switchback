import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
type Provider = typeof import("@/server/services/paymentProvider");
type Route = typeof import("@/app/api/payments/webhook/route");

let getPaymentProvider: Provider["getPaymentProvider"];
let webhook: Route["POST"];
// The provider is chosen once per process, so each test loads it afresh for its own keys.
async function load() {
  vi.resetModules();
  ({ getPaymentProvider } = await import("@/server/services/paymentProvider"));
  ({ POST: webhook } = await import("@/app/api/payments/webhook/route"));
}

const sign = (secret: string, text: string) => crypto.createHmac("sha256", secret).update(text).digest("hex");

/** No request leaves this machine: fetch is replaced, and the keys are made up. */
describe("Razorpay adapter", () => {
  const fetchMock = vi.fn();
  beforeEach(async () => {
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_unit");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "unit-key-secret");
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "unit-webhook-secret");
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
    await load();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const reply = (body: unknown, status = 200) => fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

  it("creates an order in paise", async () => {
    reply({ id: "order_1" });
    const order = await getPaymentProvider().createOrder({ amountPaise: 2_760_000, receipt: "GOI-1" });
    expect(order).toMatchObject({ orderId: "order_1", isSandbox: false });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.razorpay.com/v1/orders");
    expect(JSON.parse(init.body)).toEqual({ amount: 2_760_000, currency: "INR", receipt: "GOI-1" });
  });

  it("sends the same idempotency key when a refund is retried", async () => {
    reply({ id: "rfnd_1", status: "processed" });
    const refund = { paymentId: "pay_1", amountPaise: 100, idempotencyKey: "key-1" };
    expect((await getPaymentProvider().refund(refund)).status).toBe("completed");
    expect(fetchMock.mock.calls[0][1].headers["X-Refund-Idempotency"]).toBe("key-1");
  });

  it("reports Razorpay's own error", async () => {
    reply({ error: { description: "Order amount too low" } }, 400);
    await expect(getPaymentProvider().createOrder({ amountPaise: 1, receipt: "x" })).rejects.toThrow("Order amount too low");
  });

  it("accepts only a checkout signature made with our key", () => {
    const p = getPaymentProvider();
    const input = { orderId: "order_1", paymentId: "pay_1" };
    expect(p.verifyCheckoutSignature({ ...input, signature: sign("unit-key-secret", "order_1|pay_1") })).toBe(true);
    expect(p.verifyCheckoutSignature({ ...input, signature: sign("wrong", "order_1|pay_1") })).toBe(false);
    expect(p.verifyCheckoutSignature({ ...input, signature: "" })).toBe(false);
  });

  const post = (body: string, signature?: string) =>
    webhook(new Request("http://localhost/api/payments/webhook", { method: "POST", body, headers: signature ? { "x-razorpay-signature": signature } : {} }));

  it("refuses unsigned and wrongly signed webhooks", async () => {
    expect((await post("{}")).status).toBe(400);
    expect((await post("{}", sign("wrong", "{}"))).status).toBe(400);
  });

  it("acknowledges a signed notice for an order we don't have", async () => {
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_x", order_id: "order_missing", amount: 100 } } } });
    expect((await post(body, sign("unit-webhook-secret", body))).status).toBe(200);
  });

  it("isn't reachable while the test provider is in use", async () => {
    vi.stubEnv("RAZORPAY_KEY_ID", "");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "");
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "");
    await load();
    expect((await post("{}", "x")).status).toBe(404);
  });
});

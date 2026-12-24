import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  bookingPriceSnapshots,
  bookings,
  additionalCharges,
  availabilityBlocks,
  inspections,
  notifications,
  partnerLedgerEntries,
  partners,
  payments,
  pickupLocations,
  refunds,
  securityDeposits,
  users,
  vehicles,
} from "@/db/schema";
import { createBookingHold, BookingError } from "@/server/services/booking";
import { createOrderForBooking, confirmPaymentCaptured, markPaymentFailed, PaymentError } from "@/server/services/payments";
import { requestCancellation } from "@/server/services/cancellation";
import { decideCharge, reconcileDeposit, respondToCharge } from "@/server/services/deposits";
import { processRefund } from "@/server/services/refunds";
import { transitionBooking } from "@/server/services/bookingStateMachine";

// Runs against a local Postgres only (see vitest.setup.ts). Rows are tagged with RUN_ID and
// left behind: the database is disposable.
const RUN_ID = Date.now().toString(36);

let partnerId: string;
let pickupLocationId: string;
let vehicleBId: string;
let customer1Id: string;
let customer2Id: string;

async function createUser(email: string, role: "customer" | "partner_owner") {
  const [user] = await db
    .insert(users)
    .values({ email, passwordHash: "test-hash-not-used", fullName: "Test User", role })
    .returning();
  return user.id;
}

beforeAll(async () => {
  customer1Id = await createUser(`test-customer-1-${RUN_ID}@example.com`, "customer");
  customer2Id = await createUser(`test-customer-2-${RUN_ID}@example.com`, "customer");
  const ownerId = await createUser(`test-owner-${RUN_ID}@example.com`, "partner_owner");

  const [partner] = await db
    .insert(partners)
    .values({
      ownerUserId: ownerId,
      businessName: `Test Partner ${RUN_ID}`,
      contactPhone: "+910000000000",
      contactEmail: `test-owner-${RUN_ID}@example.com`,
      addressLine1: "Test Address",
      commissionBps: 1500,
      status: "approved",
      approvedAt: new Date(),
    })
    .returning();
  partnerId = partner.id;

  const [location] = await db
    .insert(pickupLocations)
    .values({ partnerId, name: "Test Counter", addressLine: "Test Rd", area: "Test Area" })
    .returning();
  pickupLocationId = location.id;

  await db
    .insert(vehicles)
    .values({
      partnerId,
      pickupLocationId,
      slug: `test-vehicle-a-${RUN_ID}`,
      category: "motorcycle",
      make: "Test",
      model: "Bike A",
      registrationNumber: `TEST-A-${RUN_ID}`,
      dailyRatePaise: 150000,
      securityDepositPaise: 300000,
      minRentalHours: 4,
      status: "published",
      isListed: true,
      publishedAt: new Date(),
    });

  const [vehicleB] = await db
    .insert(vehicles)
    .values({
      partnerId,
      pickupLocationId,
      slug: `test-vehicle-b-${RUN_ID}`,
      category: "motorcycle",
      make: "Test",
      model: "Bike B",
      registrationNumber: `TEST-B-${RUN_ID}`,
      dailyRatePaise: 150000,
      securityDepositPaise: 300000,
      minRentalHours: 4,
      status: "published",
      isListed: true,
      publishedAt: new Date(),
    })
    .returning();
  vehicleBId = vehicleB.id;
});

function futureRange(daysFromNow: number, durationHours = 24) {
  // 11:00 IST, inside the default counter hours whatever time the tests run.
  const day = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const startsAt = new Date(`${day}T05:30:00Z`);
  const endsAt = new Date(startsAt.getTime() + durationHours * 60 * 60 * 1000);
  return { startsAt, endsAt };
}

// Unpaid holds from earlier tests would hit the per-customer limit.
beforeEach(async () => {
  await db
    .update(bookings)
    .set({ holdExpiresAt: new Date(0) })
    .where(inArray(bookings.customerUserId, [customer1Id, customer2Id]));
});

describe("booking + payment + cancellation (acceptance tests)", () => {
  it("creates a pending_checkout hold with an immutable price snapshot (acceptance test #2, #3)", async () => {
    const { startsAt, endsAt } = futureRange(10);
    const hold = await createBookingHold({
      vehicleSlug: `test-vehicle-a-${RUN_ID}`,
      customerUserId: customer1Id,
      startsAt,
      endsAt,
      pickupMethod: "partner_counter",
      driverFullName: "Riya Sharma",
      driverPhone: "+919800000000",
      driverLicenceNumber: "HP1234567890",
    });

    const [booking] = await db.select().from(bookings).where(eq(bookings.id, hold.bookingId));
    expect(booking.status).toBe("pending_checkout");
    expect(booking.holdExpiresAt).not.toBeNull();

    const [snapshot] = await db.select().from(bookingPriceSnapshots).where(eq(bookingPriceSnapshots.bookingId, hold.bookingId));
    expect(snapshot.subtotalPaise).toBe(150000);
    expect(snapshot.depositPaise).toBe(300000);
    expect(snapshot.totalPayablePaise).toBe(150000 + 300000);
  });

  it("rejects a return time before the pickup time before touching the database", async () => {
    const { startsAt } = futureRange(11);
    await expect(
      createBookingHold({
        vehicleSlug: `test-vehicle-a-${RUN_ID}`,
        customerUserId: customer1Id,
        startsAt,
        endsAt: new Date(startsAt.getTime() - 1000),
        pickupMethod: "partner_counter",
        driverFullName: "Riya Sharma",
        driverPhone: "+919800000000",
        driverLicenceNumber: "HP1234567890",
      })
    ).rejects.toThrow(BookingError);
  });

  it("prevents two concurrent holds from overlapping on the same vehicle (acceptance test #7)", async () => {
    const { startsAt, endsAt } = futureRange(20);

    const attempt = (customerUserId: string) =>
      createBookingHold({
        vehicleSlug: `test-vehicle-b-${RUN_ID}`,
        customerUserId,
        startsAt,
        endsAt,
        pickupMethod: "partner_counter",
        driverFullName: "Concurrent Test",
        driverPhone: "+919800000001",
        driverLicenceNumber: "HP0000000000",
      });

    const results = await Promise.allSettled([attempt(customer1Id), attempt(customer2Id)]);

    const fulfilled = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<Awaited<ReturnType<typeof attempt>>>[];
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(BookingError);
  }, 30000);

  it("does not confirm a booking on a failed payment, and confirms + posts the ledger on a captured one (acceptance test #5)", async () => {
    const { startsAt, endsAt } = futureRange(30);

    const holdA = await createBookingHold({
      vehicleSlug: `test-vehicle-a-${RUN_ID}`,
      customerUserId: customer1Id,
      startsAt,
      endsAt,
      pickupMethod: "partner_counter",
      driverFullName: "Pay Fail Test",
      driverPhone: "+919800000002",
      driverLicenceNumber: "HP1111111111",
    });

    const order = await createOrderForBooking(holdA.bookingId, customer1Id);
    expect(order.isSandbox).toBe(true); // no RAZORPAY_* keys in this environment

    await markPaymentFailed({
      providerOrderId: order.orderId,
      providerEventId: `evt-fail-${RUN_ID}`,
      reason: "test failure",
    });

    const [failedBooking] = await db.select().from(bookings).where(eq(bookings.id, holdA.bookingId));
    expect(failedBooking.status).toBe("payment_failed");

    // A fresh booking for the success path (test#2's vehicle A slot from day 10 is taken,
    // day 40 is free).
    const { startsAt: s2, endsAt: e2 } = futureRange(40);
    const holdB = await createBookingHold({
      vehicleSlug: `test-vehicle-a-${RUN_ID}`,
      customerUserId: customer1Id,
      startsAt: s2,
      endsAt: e2,
      pickupMethod: "partner_counter",
      driverFullName: "Pay Success Test",
      driverPhone: "+919800000003",
      driverLicenceNumber: "HP2222222222",
    });

    const orderB = await createOrderForBooking(holdB.bookingId, customer1Id);
    const eventId = `evt-success-${RUN_ID}`;

    await confirmPaymentCaptured({
      providerOrderId: orderB.orderId,
      providerPaymentId: `pay_${RUN_ID}`,
      providerEventId: eventId,
      rawVerifiedPayload: { test: true },
    });

    const [confirmedBooking] = await db.select().from(bookings).where(eq(bookings.id, holdB.bookingId));
    expect(confirmedBooking.status).toBe("confirmed");

    const ledgerEntries = await db.select().from(partnerLedgerEntries).where(eq(partnerLedgerEntries.bookingId, holdB.bookingId));
    expect(ledgerEntries).toHaveLength(2);
    const credit = ledgerEntries.find((e) => e.type === "booking_credit")!;
    const debit = ledgerEntries.find((e) => e.type === "commission_debit")!;
    expect(credit.amountPaise).toBe(150000);
    expect(debit.amountPaise).toBe(-Math.round(150000 * 0.15));

    // Replaying the exact same webhook event id must not duplicate the ledger
    // (acceptance test #6 — idempotent webhook processing).
    await confirmPaymentCaptured({
      providerOrderId: orderB.orderId,
      providerPaymentId: `pay_${RUN_ID}`,
      providerEventId: eventId,
      rawVerifiedPayload: { test: true },
    });
    const ledgerAfterReplay = await db.select().from(partnerLedgerEntries).where(eq(partnerLedgerEntries.bookingId, holdB.bookingId));
    expect(ledgerAfterReplay).toHaveLength(2);

    // Cancellation on a confirmed, far-future booking should refund close to 100%.
    const result = await requestCancellation({
      bookingId: holdB.bookingId,
      actorUserId: customer1Id,
      actorRole: "customer",
      reason: "test cancellation",
    });
    expect(result.refundAmountPaise).toBe(150000 + 300000); // full rental + full deposit

    const [refundRow] = await db.select().from(refunds).where(eq(refunds.bookingId, holdB.bookingId));
    expect(refundRow.amountPaise).toBe(450000);

    const [cancelledBooking] = await db.select().from(bookings).where(eq(bookings.id, holdB.bookingId));
    expect(cancelledBooking.status).toBe("refund_pending");
  }, 60000);

  const hold = async (daysFromNow: number, customerUserId: string) => {
    const result = await createBookingHold({
      vehicleSlug: `test-vehicle-b-${RUN_ID}`,
      customerUserId,
      ...futureRange(daysFromNow),
      pickupMethod: "partner_counter",
      driverFullName: "Regression Test",
      driverPhone: "+919800000004",
      driverLicenceNumber: "HP3333333333",
    });
    return result.bookingId;
  };
  const statusOf = async (id: string) => (await db.select().from(bookings).where(eq(bookings.id, id)))[0].status;
  const cancel = (bookingId: string) =>
    requestCancellation({ bookingId, actorUserId: customer1Id, actorRole: "customer", reason: "test" });
  const fail = async (bookingId: string) => {
    const order = await createOrderForBooking(bookingId, customer1Id);
    await markPaymentFailed({ providerOrderId: order.orderId, providerEventId: `evt-${order.orderId}`, reason: "test" });
  };

  it("cancels unpaid bookings at every pre-payment stage with no refund", async () => {
    const pending = await hold(50, customer1Id);
    expect(await cancel(pending)).toEqual({ refundAmountPaise: 0 });
    expect(await statusOf(pending)).toBe("cancelled");

    const awaiting = await hold(50, customer1Id);
    await createOrderForBooking(awaiting, customer1Id);
    await cancel(awaiting);
    expect(await statusOf(awaiting)).toBe("cancelled");

    const failed = await hold(50, customer1Id);
    await fail(failed);
    await cancel(failed);
    expect(await statusOf(failed)).toBe("cancelled");
  }, 60000);

  it("lets a customer retry after a failed payment, and refunds the successful attempt", async () => {
    const id = await hold(60, customer1Id);
    await fail(id);
    const retry = await createOrderForBooking(id, customer1Id);
    await confirmPaymentCaptured({
      providerOrderId: retry.orderId,
      providerPaymentId: `pay_retry_${RUN_ID}`,
      providerEventId: `evt-retry-${RUN_ID}`,
      rawVerifiedPayload: { test: true },
    });
    expect(await statusOf(id)).toBe("confirmed");
    expect((await cancel(id)).refundAmountPaise).toBe(450000);
  }, 60000);

  it("refuses a payment retry once someone else has taken the slot", async () => {
    const id = await hold(70, customer1Id);
    await fail(id);
    await hold(70, customer2Id);
    await expect(createOrderForBooking(id, customer1Id)).rejects.toThrow(PaymentError);
    expect(await statusOf(id)).toBe("payment_failed");
  }, 60000);

  // ── Money and access regressions ──────────────────────────────────────────

  const pay = async (bookingId: string, customerId = customer1Id, tag = "") => {
    const order = await createOrderForBooking(bookingId, customerId);
    await capture(order.orderId, tag);
    return order.orderId;
  };
  const capture = (orderId: string, tag = "", amountPaise?: number) =>
    confirmPaymentCaptured({
      providerOrderId: orderId,
      providerPaymentId: `pay_${orderId}${tag}`,
      providerEventId: `evt_${orderId}${tag}`,
      rawVerifiedPayload: {},
      amountPaise,
    });
  const refundsOf = (id: string) => db.select().from(refunds).where(eq(refunds.bookingId, id));
  const depositOf = async (id: string) => (await db.select().from(securityDeposits).where(eq(securityDeposits.bookingId, id)))[0];
  const complete = async (id: string) => {
    for (const to of ["pickup_in_progress", "active", "return_in_progress", "completed"] as const) {
      await db.transaction((tx) => transitionBooking(tx, { bookingId: id, to, actorRole: "system" }));
    }
    await db.transaction((tx) => reconcileDeposit(tx, id));
  };

  it("stops another partner, or another customer, from cancelling a booking", async () => {
    const id = await hold(80, customer1Id);
    await pay(id);
    const base = { bookingId: id, actorUserId: customer2Id, reason: "test" };
    await expect(requestCancellation({ ...base, actorRole: "customer" })).rejects.toThrow(/your own/);
    await expect(requestCancellation({ ...base, actorRole: "partner_owner" })).rejects.toThrow(/your own/);
    await expect(requestCancellation({ ...base, actorRole: "partner_owner", partnerId: crypto.randomUUID() })).rejects.toThrow(/your own/);
    expect(await statusOf(id)).toBe("confirmed");
  });

  it("refunds everything when the partner cancels, however late", async () => {
    const id = await hold(81, customer1Id);
    await pay(id);
    await db.update(bookings).set({ startsAt: new Date(Date.now() + 3_600_000), endsAt: new Date(Date.now() + 7_200_000) }).where(eq(bookings.id, id));
    const { refundAmountPaise } = await requestCancellation({ bookingId: id, actorUserId: customer2Id, actorRole: "partner_owner", partnerId, reason: "breakdown" });
    expect(refundAmountPaise).toBe(450_000);
  });

  it("keeps a captured payment captured when a failure notice arrives late", async () => {
    const id = await hold(82, customer1Id);
    const orderId = await pay(id);
    await markPaymentFailed({ providerOrderId: orderId, providerEventId: `late_${orderId}`, reason: "earlier attempt" });
    const [payment] = await db.select().from(payments).where(eq(payments.providerOrderId, orderId));
    expect(payment.status).toBe("captured");
    expect(await statusOf(id)).toBe("confirmed");
  });

  it("confirms money that arrives after the hold ended if the vehicle is still free", async () => {
    const id = await hold(83, customer1Id);
    const { orderId } = await createOrderForBooking(id, customer1Id);
    await db.update(bookings).set({ status: "expired" }).where(eq(bookings.id, id));
    await capture(orderId);
    expect(await statusOf(id)).toBe("confirmed");
  });

  it("queues a full refund when late money arrives and the slot is gone", async () => {
    const id = await hold(84, customer1Id);
    const { orderId } = await createOrderForBooking(id, customer1Id);
    await db.update(bookings).set({ status: "expired" }).where(eq(bookings.id, id));
    await pay(await hold(84, customer2Id), customer2Id);
    await capture(orderId);
    expect(await statusOf(id)).toBe("expired");
    expect(await refundsOf(id)).toMatchObject([{ kind: "payment_mismatch", amountPaise: 450_000, status: "requested" }]);
    const [payment] = await db.select().from(payments).where(eq(payments.providerOrderId, orderId));
    expect(payment.reviewStatus).toBe("needs_review");
  });

  it("never confirms a booking on the wrong amount", async () => {
    const id = await hold(85, customer1Id);
    const { orderId } = await createOrderForBooking(id, customer1Id);
    await capture(orderId, "", 100);
    expect(await statusOf(id)).toBe("awaiting_payment");
    expect(await refundsOf(id)).toMatchObject([{ kind: "payment_mismatch", amountPaise: 100 }]);
  });

  it("reuses the open order instead of creating a second one", async () => {
    const id = await hold(86, customer1Id);
    const [a, b] = [await createOrderForBooking(id, customer1Id), await createOrderForBooking(id, customer1Id)];
    expect(b.orderId).toBe(a.orderId);
  });

  it("returns the full deposit after a clean return, once, and leaves the booking completed", async () => {
    const id = await hold(87, customer1Id);
    await pay(id);
    expect((await depositOf(id)).status).toBe("held");
    await complete(id);
    await db.transaction((tx) => reconcileDeposit(tx, id));
    const rows = await refundsOf(id);
    expect(rows).toMatchObject([{ kind: "deposit", amountPaise: 300_000 }]);
    await Promise.allSettled([processRefund(rows[0].id), processRefund(rows[0].id)]);
    expect((await depositOf(id)).status).toBe("refunded");
    expect(await statusOf(id)).toBe("completed");
    const [payment] = await db.select().from(payments).where(eq(payments.bookingId, id));
    expect(payment.status).toBe("partially_refunded");
    const told = await db.select().from(notifications).where(eq(notifications.dedupeKey, `app:refund.completed:${customer1Id}:${rows[0].id}`));
    expect(told).toHaveLength(1);
  });

  it("holds only the disputed part, then settles it on the admin's decision", async () => {
    const id = await hold(88, customer1Id);
    await pay(id);
    await db.insert(inspections).values({ bookingId: id, type: "return", performedByUserId: customer2Id, odometerReading: 100, fuelOrChargeLevelPercent: 50 });
    const [charge] = await db
      .insert(additionalCharges)
      .values({ bookingId: id, category: "damage", reason: "Scratch", amountPaise: 100_000, raisedByUserId: customer2Id })
      .returning();
    await complete(id);
    expect(await refundsOf(id)).toMatchObject([{ amountPaise: 200_000 }]);
    await expect(respondToCharge(db, { chargeId: charge.id, userId: customer2Id, accept: true })).rejects.toThrow();
    await respondToCharge(db, { chargeId: charge.id, userId: customer1Id, accept: false, note: "That mark is in the pickup photos." });
    expect((await depositOf(id)).status).toBe("disputed");
    await expect(decideCharge(db, { chargeId: charge.id, adminId: customer2Id, approvedPaise: 100_001, note: "x" })).rejects.toThrow();
    await decideCharge(db, { chargeId: charge.id, adminId: customer2Id, approvedPaise: 40_000, note: "Partly new" });
    expect((await refundsOf(id)).map((r) => r.amountPaise).sort()).toEqual([200_000, 60_000]);
    const ledger = await db.select().from(partnerLedgerEntries).where(eq(partnerLedgerEntries.bookingId, id));
    expect(ledger.find((l) => l.type === "deduction_credit")?.amountPaise).toBe(40_000);
    for (const r of await refundsOf(id)) await processRefund(r.id);
    expect((await depositOf(id)).status).toBe("partially_refunded");
  });

  it("respects a partner's block and counter hours", async () => {
    const range = futureRange(90);
    await db.insert(availabilityBlocks).values({ vehicleId: vehicleBId, ...range, kind: "offline_booking", reason: "Walk-in", createdByUserId: customer2Id });
    await expect(hold(90, customer1Id)).rejects.toThrow(/blocked/);
    await expect(
      createBookingHold({
        vehicleSlug: `test-vehicle-b-${RUN_ID}`,
        customerUserId: customer1Id,
        startsAt: new Date(range.startsAt.getTime() + 5 * 86_400_000 - 8 * 3_600_000), // 03:00 IST
        endsAt: new Date(range.endsAt.getTime() + 5 * 86_400_000),
        pickupMethod: "partner_counter",
        driverFullName: "Night Owl",
        driverPhone: "+919800000004",
        driverLicenceNumber: "HP3333333333",
      })
    ).rejects.toThrow(/counter is open/);
  });
});

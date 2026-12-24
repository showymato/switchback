import { describe, expect, it } from "vitest";
import { rentalRefundPercent } from "@/server/services/cancellation";
import { depositPosition } from "@/server/services/deposits";
import { calculatePrice, DEFAULT_CANCELLATION_POLICY } from "@/server/services/pricing";
import { counterHoursProblem } from "@/lib/counter-hours";

const pickup = new Date("2027-05-10T04:30:00Z"); // 10:00 IST
const MIN = 60_000;
const before = (minutes: number) => rentalRefundPercent(DEFAULT_CANCELLATION_POLICY, pickup, new Date(pickup.getTime() - minutes * MIN));

describe("cancellation boundaries", () => {
  it.each([
    ["25 hours before", 25 * 60, 100],
    ["exactly 24 hours before", 24 * 60, 100],
    ["23 h 59 min before", 24 * 60 - 1, 50],
    ["exactly 6 hours before", 6 * 60, 50],
    ["5 h 59 min before", 6 * 60 - 1, 0],
    ["at pickup", 0, 0],
    ["after pickup", -60, 0],
  ])("%s", (_, minutes, percent) => expect(before(minutes)).toBe(percent));
});

describe("Mahindra Thar price check", () => {
  const vehicle = { dailyRatePaise: 380_000, hourlyRatePaise: null, weekendRatePaise: null, includedKmPerDay: 200, extraKmRatePaise: 1500, securityDepositPaise: 2_000_000, minRentalHours: 24 };
  const startsAt = pickup;
  const endsAt = new Date(pickup.getTime() + 48 * 60 * MIN);
  const price = (deliveryChargePaise: number) =>
    calculatePrice({ vehicle: { ...vehicle, deliveryChargePaise }, commissionBps: 1500, startsAt, endsAt, pickupMethod: "hotel_delivery" });

  it("is ₹7,600 + ₹20,000 deposit = ₹27,600 for two days", () => {
    expect(price(0)).toMatchObject({ subtotalPaise: 760_000, depositPaise: 2_000_000, totalPayablePaise: 2_760_000 });
  });
  it("is ₹28,100 with ₹500 delivery", () => expect(price(50_000).totalPayablePaise).toBe(2_810_000));
});

describe("deposit position", () => {
  const charge = (reviewStatus: string, amountPaise: number, approvedAmountPaise: number | null = null) => ({ reviewStatus, amountPaise, approvedAmountPaise });
  const release = (charges: ReturnType<typeof charge>[], refundedPaise = 0) => depositPosition({ depositPaise: 100_000, charges, refundedPaise }).releasePaise;

  it("releases everything when nothing is claimed", () => expect(release([])).toBe(100_000));
  it("holds back only the contested part", () => expect(release([charge("disputed", 30_000)])).toBe(70_000));
  it("releases the rest once a charge is reduced", () => expect(release([charge("resolved", 30_000, 10_000)], 70_000)).toBe(20_000));
  it("never releases the same money twice", () => expect(release([], 100_000)).toBe(0));
  it("never goes negative", () => expect(release([charge("confirmed", 100_000, 100_000)], 0)).toBe(0));
});

describe("counter hours", () => {
  const counter = { openingTime: "08:00", closingTime: "20:00" };
  const at = (iso: string) => new Date(iso);
  it("allows times inside opening hours in IST", () => expect(counterHoursProblem(counter, at("2027-05-10T02:30:00Z"), at("2027-05-11T14:30:00Z"))).toBeNull());
  it("rejects an early pickup", () => expect(counterHoursProblem(counter, at("2027-05-10T02:00:00Z"), at("2027-05-11T14:00:00Z"))).toMatch(/Pickup/));
  it("rejects a late return", () => expect(counterHoursProblem(counter, at("2027-05-10T03:00:00Z"), at("2027-05-11T15:30:00Z"))).toMatch(/Return/));
});

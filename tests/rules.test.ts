import { beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import { dateProblem, MAX_RENTAL_DAYS } from "@/lib/search";
import { extraKmCharge, lateReturnCharge } from "@/lib/inspection";
import { refundDeadlines } from "@/lib/refund-deadlines";
import { rentalRefundPercent } from "@/server/services/cancellation";
import { MAX_UPLOAD_BYTES, processListingPhoto, processPrivateFile } from "@/server/services/images";

const HOUR = 3_600_000;
const pickup = new Date("2027-05-10T05:30:00Z");
const policy = { freeCancellationHours: 24, partialRefundPercent: 50, partialRefundCutoffHours: 6 };
const before = (ms: number) => new Date(pickup.getTime() - ms);

describe("cancellation boundaries", () => {
  it.each([
    [24 * HOUR, 100],
    [24 * HOUR - 1, 50],
    [6 * HOUR, 50],
    [6 * HOUR - 1, 0],
    [0, 0],
  ])("%i ms before pickup returns %i%%", (ms, percent) => {
    expect(rentalRefundPercent(policy, pickup, before(ms))).toBe(percent);
  });

  it("shows deadlines that agree with what is actually refunded", () => {
    for (const d of refundDeadlines(policy, pickup, before(72 * HOUR))) {
      expect(rentalRefundPercent(policy, pickup, d.until)).toBe(d.percent);
    }
  });

  it("leaves out deadlines that have passed", () => {
    expect(refundDeadlines(policy, pickup, before(5 * HOUR)).map((d) => d.percent)).toEqual([0]);
  });
});

describe("charges at return", () => {
  it("charges nothing up to the included distance", () => {
    expect(extraKmCharge({ drivenKm: 300, includedKm: 300, ratePaise: 800 })).toBeNull();
    expect(extraKmCharge({ drivenKm: 301, includedKm: 300, ratePaise: 800 })?.amountPaise).toBe(800);
    expect(extraKmCharge({ drivenKm: 900, includedKm: null, ratePaise: 800 })).toBeNull();
  });
  it("allows 30 minutes, then counts each started hour", () => {
    const late = (minutes: number) => lateReturnCharge({ dueAt: pickup, returnedAt: new Date(pickup.getTime() + minutes * 60_000), ratePaise: 10_000 })?.amountPaise ?? 0;
    expect([0, 30, 31, 60, 61].map(late)).toEqual([0, 0, 10_000, 10_000, 20_000]);
  });
});

describe("search dates", () => {
  const now = new Date("2027-05-01T00:00:00Z");
  it("accepts a normal range and says nothing when dates are missing", () => {
    expect(dateProblem("2027-05-10T10:00", "2027-05-12T10:00", now)).toBeNull();
    expect(dateProblem(undefined, undefined, now)).toBeNull();
  });
  it("explains each kind of bad range", () => {
    expect(dateProblem("2027-05-12T10:00", "2027-05-10T10:00", now)).toMatch(/after pickup/);
    expect(dateProblem("2027-04-10T10:00", "2027-05-10T10:00", now)).toMatch(/passed/);
    expect(dateProblem("2027-05-10T10:00", "2027-06-10T10:00", now)).toMatch(String(MAX_RENTAL_DAYS));
  });
});

describe("uploads", () => {
  let photo: Buffer;
  beforeAll(async () => {
    photo = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#456" } })
      .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "32/1 14/1 0/1" } })
      .jpeg()
      .toBuffer();
  });
  it("re-encodes photos and drops their location data", async () => {
    expect((await sharp(photo).metadata()).exif).toBeDefined();
    const out = await processListingPhoto(photo);
    const full = await sharp(out.full).metadata();
    expect(full).toMatchObject({ format: "webp", width: 1600 });
    expect(full.exif).toBeUndefined();
    expect((await sharp(out.thumb).metadata()).width).toBe(720);
  });
  it("judges a file by its contents, not its name", async () => {
    const html = Buffer.from("<script>alert(1)</script>");
    await expect(processListingPhoto(html)).rejects.toThrow(/JPEG/);
    await expect(processPrivateFile(html, true)).rejects.toThrow(/PDF/);
    await expect(processPrivateFile(Buffer.from([0xff, 0xd8, 1, 2, 3]), false)).rejects.toThrow(/couldn’t read/);
  });
  it("takes PDFs only where they are allowed", async () => {
    const pdf = Buffer.from("%PDF-1.7 test");
    expect((await processPrivateFile(pdf, true)).ext).toBe("pdf");
    await expect(processPrivateFile(pdf, false)).rejects.toThrow();
    await expect(processListingPhoto(pdf)).rejects.toThrow();
  });
  it("refuses empty, oversized and tiny files", async () => {
    await expect(processListingPhoto(Buffer.alloc(0))).rejects.toThrow(/empty/);
    await expect(processListingPhoto(Buffer.alloc(MAX_UPLOAD_BYTES + 1))).rejects.toThrow(/4 MB/);
    const tiny = await sharp({ create: { width: 300, height: 300, channels: 3, background: "#456" } }).png().toBuffer();
    await expect(processListingPhoto(tiny)).rejects.toThrow(/too small/);
  });
});

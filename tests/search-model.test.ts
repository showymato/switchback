import { describe, expect, it } from "vitest";
import { durationHours, formatDuration, parseSearch, searchHref, toSearchParams } from "@/lib/search";
import { addDays, addMonths, daysInMonth, weekdayMon } from "@/lib/dates";
import { isFourByFour } from "@/lib/vehicle";
import { haversineKm } from "@/lib/geo";

describe("search model", () => {
  it("round-trips a full search through the URL", () => {
    const state = parseSearch(
      new URLSearchParams("category=suv&town=Shimla&area=Mall Road&startsAt=2026-12-19T10:00&endsAt=2026-12-22T10:00&fourByFour=1&delivery=1&sort=price_asc&minPrice=500")
    );
    expect(state).toMatchObject({ category: "suv", town: "Shimla", area: "Mall Road", fourByFour: true, delivery: true, sort: "price_asc", minPrice: 500 });
    expect(parseSearch(toSearchParams(state))).toEqual(state);
  });

  it("drops invalid values instead of trusting them", () => {
    const state = parseSearch({ category: "spaceship", town: "Atlantis", startsAt: "garbage", near: "999,999", minPrice: "-5", sort: "evil" });
    expect(state.category).toBeUndefined();
    expect(state.town).toBeUndefined();
    expect(state.startsAt).toBeUndefined();
    expect(state.near).toBeUndefined();
    expect(state.minPrice).toBeUndefined();
    expect(state.sort).toBeUndefined();
  });

  it("rounds a visitor's location to ~100 m before it goes in a URL", () => {
    expect(searchHref("/radar", { near: { lat: 32.2659123, lng: 77.1886456 } })).toBe("/radar?near=32.266%2C77.189");
  });

  it("measures rental duration in IST", () => {
    expect(durationHours("2026-12-19T10:00", "2026-12-22T10:00")).toBe(72);
    expect(durationHours("2026-12-22T10:00", "2026-12-19T10:00")).toBeNull();
    expect(formatDuration(72)).toBe("3 days");
    expect(formatDuration(28)).toBe("1 day 4 hrs");
    expect(formatDuration(6)).toBe("6 hrs");
  });
});

describe("calendar maths", () => {
  it("handles month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addMonths("2026-12-01", 2)).toBe("2027-02-01");
    expect(daysInMonth("2028-02-01")).toBe(29);
    expect(weekdayMon("2026-12-14")).toBe(0); // a Monday
  });
});

describe("4×4 detection", () => {
  it("needs the partner to list it — being an SUV is not enough", () => {
    expect(isFourByFour(["4x4", "Hill-hold assist"])).toBe(true);
    expect(isFourByFour(["4WD"])).toBe(true);
    expect(isFourByFour(["High ground clearance"])).toBe(false);
    expect(isFourByFour([])).toBe(false);
  });
});

describe("distance", () => {
  it("computes straight-line km", () => {
    const km = haversineKm({ lat: 32.2433, lng: 77.1891 }, { lat: 32.2554, lng: 77.1834 });
    expect(km).toBeGreaterThan(1.2);
    expect(km).toBeLessThan(1.6);
  });
});

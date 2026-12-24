import { getTown, type Town } from "@/lib/himachal";

/**
 * The one search model shared by the hero booking module, the results page and the
 * Radar map. Everything lives in the URL so a search can be shared, bookmarked,
 * restored on back-navigation and read on the server without client state.
 *
 * Date-times are IST wall-clock strings ("YYYY-MM-DDTHH:mm", no offset) — the same
 * format the booking server action already accepts.
 */

export const CATEGORIES = ["motorcycle", "scooter", "car", "suv"] as const;
export type Category = (typeof CATEGORIES)[number];

export const SORTS = ["recommended", "price_asc", "price_desc", "distance", "deposit_asc", "rating"] as const;
export const FUELS = ["petrol", "diesel", "electric", "hybrid"] as const;
export type Fuel = (typeof FUELS)[number];
export type Sort = (typeof SORTS)[number];

export interface SearchState {
  category?: Category;
  town?: Town;
  area?: string;
  startsAt?: string;
  endsAt?: string;
  minPrice?: number;
  maxPrice?: number;
  transmission?: "manual" | "automatic";
  minSeats?: number;
  fourByFour?: boolean;
  delivery?: boolean;
  fuel?: Fuel;
  make?: string;
  maxDeposit?: number;
  minEngine?: number;
  minYear?: number;
  /** Kilometres included per day. Vehicles without a limit always match. */
  minKm?: number;
  minRating?: number;
  /** Whole-trip rental in rupees; only applied once dates are chosen. */
  maxTotal?: number;
  sort?: Sort;
  /** "lat,lng" — only ever set from the visitor's own geolocation or a map pin they chose. */
  near?: { lat: number; lng: number };
}

export type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

function get(params: RawParams, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const v = params[key];
  return (Array.isArray(v) ? v[0] : v) || undefined;
}

const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function positiveInt(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined;
}

export function parseSearch(params: RawParams): SearchState {
  const category = get(params, "category");
  const sort = get(params, "sort");
  const transmission = get(params, "transmission");
  const startsAt = get(params, "startsAt");
  const endsAt = get(params, "endsAt");
  const near = get(params, "near");

  let nearPoint: SearchState["near"];
  if (near) {
    const [lat, lng] = near.split(",").map(Number);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      nearPoint = { lat, lng };
    }
  }

  return {
    category: CATEGORIES.includes(category as Category) ? (category as Category) : undefined,
    town: getTown(get(params, "town"))?.name,
    area: get(params, "area")?.slice(0, 80),
    startsAt: startsAt && DATETIME_RE.test(startsAt) ? startsAt : undefined,
    endsAt: endsAt && DATETIME_RE.test(endsAt) ? endsAt : undefined,
    minPrice: positiveInt(get(params, "minPrice")),
    maxPrice: positiveInt(get(params, "maxPrice")),
    transmission: transmission === "manual" || transmission === "automatic" ? transmission : undefined,
    minSeats: positiveInt(get(params, "minSeats")),
    fourByFour: get(params, "fourByFour") === "1",
    delivery: get(params, "delivery") === "1",
    fuel: FUELS.find((f) => f === get(params, "fuel")),
    make: get(params, "make")?.slice(0, 60),
    maxDeposit: positiveInt(get(params, "maxDeposit")),
    minEngine: positiveInt(get(params, "minEngine")),
    minYear: positiveInt(get(params, "minYear")),
    minKm: positiveInt(get(params, "minKm")),
    minRating: positiveInt(get(params, "minRating")),
    maxTotal: positiveInt(get(params, "maxTotal")),
    sort: SORTS.includes(sort as Sort) ? (sort as Sort) : undefined,
    near: nearPoint,
  };
}

export function toSearchParams(state: SearchState): URLSearchParams {
  const p = new URLSearchParams();
  if (state.category) p.set("category", state.category);
  if (state.town) p.set("town", state.town);
  if (state.area) p.set("area", state.area);
  if (state.startsAt) p.set("startsAt", state.startsAt);
  if (state.endsAt) p.set("endsAt", state.endsAt);
  if (state.minPrice != null) p.set("minPrice", String(state.minPrice));
  if (state.maxPrice != null) p.set("maxPrice", String(state.maxPrice));
  if (state.transmission) p.set("transmission", state.transmission);
  if (state.minSeats != null) p.set("minSeats", String(state.minSeats));
  if (state.fourByFour) p.set("fourByFour", "1");
  if (state.delivery) p.set("delivery", "1");
  for (const key of ["fuel", "make", "maxDeposit", "minEngine", "minYear", "minKm", "minRating", "maxTotal"] as const) {
    if (state[key] != null) p.set(key, String(state[key]));
  }
  if (state.sort && state.sort !== "recommended") p.set("sort", state.sort);
  if (state.near) p.set("near", `${state.near.lat.toFixed(3)},${state.near.lng.toFixed(3)}`);
  return p;
}

export function searchHref(path: string, state: SearchState): string {
  const qs = toSearchParams(state).toString();
  return qs ? `${path}?${qs}` : path;
}

/** Why these dates can't be searched, or null. The same rules are enforced again at booking. */
export function dateProblem(startsAt?: string, endsAt?: string, now = new Date()): string | null {
  const s = parseIst(startsAt);
  const e = parseIst(endsAt);
  if (!s || !e) return null;
  if (e <= s) return "Return must be after pickup. Change your dates above.";
  if (s < now) return "That pickup time has passed. Choose a later one above.";
  if (e.getTime() - s.getTime() > MAX_RENTAL_DAYS * 86_400_000) return `Bookings can be up to ${MAX_RENTAL_DAYS} days. Shorten your dates above.`;
  return null;
}

export const MAX_RENTAL_DAYS = 30;

/** IST wall-clock string → absolute Date. India has no DST, so +05:30 is exact. */
export function parseIst(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}:00+05:30`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export const CATEGORY_LABEL: Record<Category, { one: string; many: string; line: string }> = {
  motorcycle: { one: "Motorcycle", many: "Motorcycles", line: "The mountain essentials." },
  scooter: { one: "Scooter", many: "Scooters", line: "Easy days around town." },
  car: { one: "Car", many: "Cars", line: "Take everyone along." },
  suv: { one: "SUV", many: "SUVs & 4×4", line: "Go beyond the ordinary." },
};

/** Category landing routes that already exist; they pin the category filter. */
export const CATEGORY_PATH: Record<Category, string> = {
  motorcycle: "/motorcycles",
  scooter: "/scooters",
  car: "/cars",
  suv: "/suvs",
};

/** Human duration, e.g. "3 days", "1 day 4 hrs", "6 hrs". */
export function formatDuration(hours: number): string {
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return `${days} day${days === 1 ? "" : "s"}${rest ? ` ${rest} hr${rest === 1 ? "" : "s"}` : ""}`;
}

export function durationHours(startsAt?: string, endsAt?: string): number | null {
  const s = parseIst(startsAt);
  const e = parseIst(endsAt);
  if (!s || !e || e <= s) return null;
  return Math.ceil((e.getTime() - s.getTime()) / 3_600_000);
}

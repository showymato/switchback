import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { partners, pickupLocations, reviews, users, vehicleDocuments, vehicleImages, vehicles, type Vehicle, type VehicleCategory } from "@/db/schema";
import { counterHoursProblem } from "@/lib/counter-hours";
import { isProduction } from "@/lib/env";
import { getOperations } from "@/server/services/settings";
import { OCCUPYING_STATUSES } from "@/server/services/availability";
import { calculatePrice, PricingError } from "@/server/services/pricing";
import { haversineKm, parseCoord } from "@/lib/geo";
import { FOUR_BY_FOUR_SQL_PATTERN, isFourByFour } from "@/lib/vehicle";
import { dateProblem, parseIst, type Fuel, type SearchState, type Sort } from "@/lib/search";

export interface VehicleSearchFilters {
  category?: VehicleCategory;
  town?: string;
  area?: string;
  startsAt?: Date;
  endsAt?: Date;
  minPricePaise?: number;
  maxPricePaise?: number;
  transmission?: "manual" | "automatic";
  minSeats?: number;
  fourByFour?: boolean;
  delivery?: boolean;
  near?: { lat: number; lng: number };
  /** Restrict to these listings (saved / compare / recently viewed). */
  slugs?: string[];
  fuel?: Fuel;
  make?: string;
  /** Matches the model name, for pages about one model. */
  model?: string;
  maxDepositPaise?: number;
  minEngine?: number;
  minYear?: number;
  minKm?: number;
  minRating?: number;
  maxTotalPaise?: number;
  sort?: Sort;
}

const occupyingStatusSql = sql.join(
  OCCUPYING_STATUSES.map((s) => sql`${s}`),
  sql`, `
);

/**
 * Conditions every publicly listed vehicle must meet. On the live site that includes real photos,
 * in-date documents and a real (not demo) partner, so a document that expires overnight takes its
 * vehicle off the site by itself. createBookingHold() applies the same rules through listingBlocker().
 */
export async function listedConditions(): Promise<SQL[]> {
  const base = [eq(vehicles.status, "published"), eq(vehicles.isListed, true), eq(partners.status, "approved")];
  if (!isProduction()) return base;
  const { photoMinimum: n, requiredVehicleDocuments } = await getOperations();
  return [
    ...base,
    eq(partners.isDemo, false),
    sql`(select count(*) from ${vehicleImages} vi where vi.vehicle_id = ${vehicles.id}) >=
      case ${vehicles.category} when 'motorcycle' then ${n.motorcycle}::int when 'scooter' then ${n.scooter}::int when 'car' then ${n.car}::int else ${n.suv}::int end`,
    ...requiredVehicleDocuments.map(
      (type) => sql`exists (select 1 from ${vehicleDocuments} vd where vd.vehicle_id = ${vehicles.id}
        and vd.document_type = ${type} and vd.status = 'approved' and (vd.expires_on is null or vd.expires_on > now()))`
    ),
  ];
}

export function filtersFromSearch(state: SearchState): VehicleSearchFilters {
  return {
    category: state.category,
    town: state.town,
    area: state.area,
    // Impossible dates are explained on the page and left out of the search.
    ...(dateProblem(state.startsAt, state.endsAt) ? {} : { startsAt: parseIst(state.startsAt), endsAt: parseIst(state.endsAt) }),
    minPricePaise: state.minPrice != null ? state.minPrice * 100 : undefined,
    maxPricePaise: state.maxPrice != null ? state.maxPrice * 100 : undefined,
    transmission: state.transmission,
    minSeats: state.minSeats,
    fourByFour: state.fourByFour,
    delivery: state.delivery,
    near: state.near,
    fuel: state.fuel,
    make: state.make,
    maxDepositPaise: state.maxDeposit != null ? state.maxDeposit * 100 : undefined,
    minEngine: state.minEngine,
    minYear: state.minYear,
    minKm: state.minKm,
    minRating: state.minRating,
    maxTotalPaise: state.maxTotal != null ? state.maxTotal * 100 : undefined,
    sort: state.sort,
  };
}

/** Search results reach the browser, so details meant for the partner and admins are left out. */
export type PublicVehicle = Omit<Vehicle, "registrationNumber" | "rejectionReason">;

function publicVehicle(vehicle: Vehicle): PublicVehicle {
  const copy: Partial<Vehicle> = { ...vehicle };
  delete copy.registrationNumber;
  delete copy.rejectionReason;
  return copy as PublicVehicle;
}

export async function searchVehicles(filters: VehicleSearchFilters) {
  const conditions = await listedConditions();

  if (filters.category) conditions.push(eq(vehicles.category, filters.category));
  if (filters.town) conditions.push(eq(pickupLocations.town, filters.town));
  if (filters.area) conditions.push(eq(pickupLocations.area, filters.area));
  if (filters.minPricePaise != null) conditions.push(gte(vehicles.dailyRatePaise, filters.minPricePaise));
  if (filters.maxPricePaise != null) conditions.push(lte(vehicles.dailyRatePaise, filters.maxPricePaise));
  if (filters.transmission) conditions.push(eq(vehicles.transmission, filters.transmission));
  if (filters.minSeats != null) conditions.push(gte(vehicles.seatingCapacity, filters.minSeats));
  if (filters.delivery) conditions.push(sql`'hotel_delivery' = ANY(${vehicles.pickupMethods})`);
  if (filters.fourByFour) conditions.push(sql`${vehicles.features}::text ~* ${FOUR_BY_FOUR_SQL_PATTERN}`);
  if (filters.fuel) conditions.push(eq(vehicles.fuelType, filters.fuel));
  if (filters.make) conditions.push(ilike(vehicles.make, filters.make.replace(/[\\%_]/g, "\\$&")));
  if (filters.model) conditions.push(ilike(vehicles.model, `%${filters.model.replace(/[\\%_]/g, "\\$&")}%`));
  if (filters.maxDepositPaise != null) conditions.push(lte(vehicles.securityDepositPaise, filters.maxDepositPaise));
  if (filters.minEngine != null) conditions.push(gte(vehicles.engineCc, filters.minEngine));
  if (filters.minYear != null) conditions.push(gte(vehicles.year, filters.minYear));
  if (filters.minKm != null) conditions.push(or(isNull(vehicles.includedKmPerDay), gte(vehicles.includedKmPerDay, filters.minKm))!);
  if (filters.slugs) {
    if (filters.slugs.length === 0) return [];
    conditions.push(inArray(vehicles.slug, filters.slugs));
  }

  const hasDates = Boolean(filters.startsAt && filters.endsAt && filters.endsAt > filters.startsAt);
  if (hasDates) {
    conditions.push(
      sql`NOT EXISTS (
        SELECT 1 FROM bookings b
        WHERE b.vehicle_id = ${vehicles.id}
          AND b.status IN (${occupyingStatusSql})
          AND b.starts_at < ${filters.endsAt}
          AND b.ends_at > ${filters.startsAt}
          -- an expired hold no longer occupies the calendar, even before it is swept
          AND NOT (b.status IN ('pending_checkout', 'awaiting_payment') AND b.hold_expires_at < now())
      )`
    );
    conditions.push(
      sql`NOT EXISTS (
        SELECT 1 FROM availability_blocks ab
        WHERE ab.vehicle_id = ${vehicles.id}
          AND ab.starts_at < ${filters.endsAt}
          AND ab.ends_at > ${filters.startsAt}
      )`
    );
  }

  const orderBy =
    filters.sort === "price_asc"
      ? [asc(vehicles.dailyRatePaise)]
      : filters.sort === "price_desc"
        ? [desc(vehicles.dailyRatePaise)]
        : filters.sort === "deposit_asc"
          ? [asc(vehicles.securityDepositPaise)]
          : [desc(vehicles.publishedAt), asc(vehicles.id)];

  const rows = await db
    .select({
      vehicle: vehicles,
      partnerName: partners.businessName,
      partnerStatus: partners.status,
      isDemo: partners.isDemo,
      commissionBps: partners.commissionBps,
      pickupAddress: pickupLocations.addressLine,
      openingTime: pickupLocations.openingTime,
      closingTime: pickupLocations.closingTime,
      pickupTown: pickupLocations.town,
      pickupArea: pickupLocations.area,
      pickupName: pickupLocations.name,
      pickupLat: pickupLocations.latitude,
      pickupLng: pickupLocations.longitude,
      pickupLocationId: pickupLocations.id,
    })
    .from(vehicles)
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .leftJoin(pickupLocations, eq(vehicles.pickupLocationId, pickupLocations.id))
    .where(and(...conditions))
    .orderBy(...orderBy)
    .limit(200);

  if (rows.length === 0) return [];

  const images = await db
    .select()
    .from(vehicleImages)
    .where(
      sql`${vehicleImages.vehicleId} IN (${sql.join(
        rows.map((r) => sql`${r.vehicle.id}`),
        sql`, `
      )})`
    )
    .orderBy(asc(vehicleImages.sortOrder));

  const ratingRows = await db
    .select({ vehicleId: reviews.vehicleId, average: sql<number>`avg(${reviews.rating})::float8`, count: sql<number>`count(*)::int` })
    .from(reviews)
    .where(and(eq(reviews.isPublished, true), inArray(reviews.vehicleId, rows.map((r) => r.vehicle.id))))
    .groupBy(reviews.vehicleId);
  const ratings = new Map(ratingRows.map((r) => [r.vehicleId, { average: r.average, count: r.count }]));

  const imagesByVehicle = new Map<string, typeof images>();
  for (const image of images) {
    const list = imagesByVehicle.get(image.vehicleId) ?? [];
    list.push(image);
    imagesByVehicle.set(image.vehicleId, list);
  }

  let results = rows.map(({ commissionBps, pickupLat, pickupLng, openingTime, closingTime, ...r }) => {
    const lat = parseCoord(pickupLat);
    const lng = parseCoord(pickupLng);
    const location = lat != null && lng != null ? { lat, lng } : null;

    // A real quote from the same pricing function checkout uses — never an estimate
    // assembled in the UI. Counter pickup (no delivery charge) is the baseline.
    let quote: { subtotalPaise: number; hours: number; rateBasis: "hourly" | "daily" } | null = null;
    let quoteError: string | null = null;
    if (hasDates) {
      quoteError = openingTime && closingTime ? counterHoursProblem({ openingTime, closingTime }, filters.startsAt!, filters.endsAt!) : null;
      try {
        const p = calculatePrice({
          vehicle: r.vehicle,
          commissionBps,
          startsAt: filters.startsAt!,
          endsAt: filters.endsAt!,
          pickupMethod: "partner_counter",
        });
        quote = { subtotalPaise: p.subtotalPaise - p.discountPaise, hours: p.rentalDurationHours, rateBasis: p.rateBasis };
      } catch (err) {
        if (err instanceof PricingError) quoteError = err.message;
        else throw err;
      }
    }

    return {
      ...r,
      vehicle: publicVehicle(r.vehicle),
      rating: ratings.get(r.vehicle.id) ?? null,
      location,
      distanceKm: filters.near && location ? haversineKm(filters.near, location) : null,
      fourByFour: isFourByFour(r.vehicle.features),
      delivery: r.vehicle.pickupMethods.includes("hotel_delivery"),
      availabilityChecked: hasDates,
      quote,
      quoteError,
      images: imagesByVehicle.get(r.vehicle.id) ?? [],
    };
  });

  if (filters.minRating != null) results = results.filter((r) => (r.rating?.average ?? 0) >= filters.minRating!);
  if (filters.maxTotalPaise != null && hasDates) results = results.filter((r) => r.quote && r.quote.subtotalPaise <= filters.maxTotalPaise!);
  if (filters.sort === "rating") results.sort((a, b) => (b.rating?.average ?? 0) - (a.rating?.average ?? 0));
  if (filters.sort === "distance" && filters.near) {
    results.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  }

  return results;
}

export type VehicleSearchResult = Awaited<ReturnType<typeof searchVehicles>>[number];

/**
 * Pickup areas that currently have at least one publicly listed vehicle — the hero's
 * location list is built from this, so it can never offer an area with no inventory.
 */
export async function getPickupAreas() {
  const rows = await db
    .select({
      town: pickupLocations.town,
      area: pickupLocations.area,
      vehicleCount: sql<number>`count(distinct ${vehicles.id})::int`,
      lat: sql<string | null>`avg(nullif(${pickupLocations.latitude}, '')::float8)::text`,
      lng: sql<string | null>`avg(nullif(${pickupLocations.longitude}, '')::float8)::text`,
      deliveryCount: sql<number>`count(distinct ${vehicles.id}) filter (where 'hotel_delivery' = ANY(${vehicles.pickupMethods}))::int`,
    })
    .from(vehicles)
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .innerJoin(pickupLocations, eq(vehicles.pickupLocationId, pickupLocations.id))
    .where(and(...(await listedConditions()), eq(pickupLocations.isActive, true)))
    .groupBy(pickupLocations.town, pickupLocations.area)
    .orderBy(asc(pickupLocations.town), asc(pickupLocations.area));

  return rows.map((r) => ({
    town: r.town,
    area: r.area,
    vehicleCount: r.vehicleCount,
    deliveryCount: r.deliveryCount,
    lat: parseCoord(r.lat),
    lng: parseCoord(r.lng),
  }));
}

export type PickupArea = Awaited<ReturnType<typeof getPickupAreas>>[number];

/** Listed vehicle count and lowest daily rate per category, for the category catalogue. */
export async function getCategorySummary() {
  const rows = await db
    .select({
      category: vehicles.category,
      count: sql<number>`count(*)::int`,
      fromPaise: sql<number>`min(${vehicles.dailyRatePaise})::int`,
    })
    .from(vehicles)
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .where(and(...(await listedConditions())))
    .groupBy(vehicles.category);
  return Object.fromEntries(rows.map((r) => [r.category, { count: r.count, fromPaise: r.fromPaise }])) as Partial<
    Record<VehicleCategory, { count: number; fromPaise: number }>
  >;
}

export async function getVehicleBySlug(slug: string) {
  const [row] = await db
    .select({ vehicle: vehicles, partner: partners, pickupLocation: pickupLocations })
    .from(vehicles)
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .leftJoin(pickupLocations, eq(vehicles.pickupLocationId, pickupLocations.id))
    .where(eq(vehicles.slug, slug))
    .limit(1);

  if (!row) return null;

  const images = await db
    .select()
    .from(vehicleImages)
    .where(eq(vehicleImages.vehicleId, row.vehicle.id))
    .orderBy(asc(vehicleImages.sortOrder));

  return { ...row, images };
}

/**
 * Real, published customer reviews with a written comment — the homepage shows this
 * section only when at least one exists. First names only, never full names.
 */
export async function getPublishedReviews(limit = 3) {
  const rows = await db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      createdAt: reviews.createdAt,
      fullName: users.fullName,
      make: vehicles.make,
      model: vehicles.model,
    })
    .from(reviews)
    .innerJoin(users, eq(reviews.customerUserId, users.id))
    .innerJoin(vehicles, eq(reviews.vehicleId, vehicles.id))
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .where(and(eq(reviews.isPublished, true), isProduction() ? eq(partners.isDemo, false) : undefined, sql`coalesce(length(trim(${reviews.comment})), 0) > 20`))
    .orderBy(desc(reviews.createdAt))
    .limit(limit);
  return rows.map(({ fullName, ...r }) => ({ ...r, firstName: fullName.split(/\s+/)[0] ?? "Traveller" }));
}

export async function getListedMakes(category?: VehicleCategory): Promise<string[]> {
  const rows = await db
    .selectDistinct({ make: vehicles.make })
    .from(vehicles)
    .innerJoin(partners, eq(vehicles.partnerId, partners.id))
    .where(and(...(await listedConditions()), category ? eq(vehicles.category, category) : undefined))
    .orderBy(asc(vehicles.make));
  return rows.map((r) => r.make);
}

export type TownStatus = "available" | "paused" | "onboarding" | "upcoming";

/** What is really true of each town today. Towns not in the map have no partner yet ("upcoming"). */
export async function getTownStatuses(): Promise<Map<string, TownStatus>> {
  const [areas, rows] = await Promise.all([
    getPickupAreas(),
    db
      .select({ town: pickupLocations.town, published: sql<boolean>`bool_or(coalesce(${vehicles.status} = 'published', false))` })
      .from(pickupLocations)
      .innerJoin(partners, eq(pickupLocations.partnerId, partners.id))
      .leftJoin(vehicles, eq(vehicles.pickupLocationId, pickupLocations.id))
      .where(and(inArray(partners.status, ["submitted", "under_review", "changes_required", "approved"]), isProduction() ? eq(partners.isDemo, false) : undefined))
      .groupBy(pickupLocations.town),
  ]);
  const statuses = new Map<string, TownStatus>(rows.map((r) => [r.town, r.published ? "paused" : "onboarding"]));
  for (const a of areas) statuses.set(a.town, "available");
  return statuses;
}

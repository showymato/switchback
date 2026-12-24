import { ViewTransition } from "react";
import Link from "next/link";
import { BadgeCheck, MapPin, Star } from "lucide-react";
import { SaveButton } from "@/components/garage/SaveButton";
import { formatPaise, titleCase } from "@/lib/format";
import { formatKm } from "@/lib/geo";
import { formatDuration, type SearchState } from "@/lib/search";
import { cn } from "@/lib/utils";
import { placeLabel } from "@/lib/himachal";
import type { PartnerStatus, VehicleCategory } from "@/db/schema";
import type { PublicVehicle } from "@/server/queries/vehicles";
import { CardPhotos } from "./CardPhotos";

export interface VehicleCardData {
  vehicle: PublicVehicle;
  partnerName: string;
  partnerStatus: PartnerStatus;
  pickupTown: string | null;
  pickupArea: string | null;
  images: { fileKey: string; thumbKey?: string | null }[];
  /** Sample listing. Never shown on the live site. */
  isDemo?: boolean;
  rating?: { average: number; count: number } | null;
  distanceKm?: number | null;
  fourByFour?: boolean;
  availabilityChecked?: boolean;
  quote?: { subtotalPaise: number; hours: number; rateBasis: "hourly" | "daily" } | null;
  quoteError?: string | null;
}

export function vehicleHref(slug: string, search?: Pick<SearchState, "startsAt" | "endsAt">) {
  const p = new URLSearchParams();
  if (search?.startsAt && search?.endsAt) {
    p.set("startsAt", search.startsAt);
    p.set("endsAt", search.endsAt);
  }
  const qs = p.toString();
  return `/vehicles/${slug}${qs ? `?${qs}` : ""}`;
}

const CATEGORY_TAG: Record<VehicleCategory, string> = {
  motorcycle: "Motorcycle",
  scooter: "Scooter",
  car: "Car",
  suv: "SUV",
};

export function VehicleCard({
  data,
  search,
  active = false,
  priority = false,
  onPointerEnter,
  onPointerLeave,
  onFocus,
}: {
  data: VehicleCardData;
  search?: SearchState;
  active?: boolean;
  priority?: boolean;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  onFocus?: () => void;
}) {
  const { vehicle, partnerName, partnerStatus, pickupTown, pickupArea, images, quote, quoteError } = data;
  const verified = partnerStatus === "approved";
  const specs = [
    vehicle.transmission && titleCase(vehicle.transmission),
    vehicle.seatingCapacity && `${vehicle.seatingCapacity} seats`,
    vehicle.fuelType && titleCase(vehicle.fuelType),
    vehicle.engineCc && `${vehicle.engineCc} cc`,
  ].filter(Boolean) as string[];

  return (
    <article
      className={cn("group relative", active && "z-10")}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onFocus={onFocus}
    >
      <ViewTransition name={`vehicle-photo-${vehicle.id}`}>
        <div
          className={cn(
            "relative aspect-[4/3] overflow-hidden rounded-[8px] bg-ivory-deep ring-1 transition-[box-shadow,ring-color] duration-300",
            active ? "ring-2 ring-expedition" : "ring-asphalt/[0.06]"
          )}
        >
          <CardPhotos images={images.slice(0, 6)} category={vehicle.category as VehicleCategory} priority={priority} name={`${vehicle.make} ${vehicle.model}`} />
          <div className="absolute left-3 top-3 flex gap-1.5">
            <span className="rounded-[4px] bg-ivory/95 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-asphalt">
              {CATEGORY_TAG[vehicle.category as VehicleCategory]}
            </span>
            {data.fourByFour && (
              <span className="rounded-[4px] bg-alpine px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ivory">
                4×4
              </span>
            )}
            {data.isDemo && (
              <span className="rounded-[4px] bg-expedition px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-asphalt">Demo listing</span>
            )}
          </div>
          <SaveButton slug={vehicle.slug} name={`${vehicle.make} ${vehicle.model}`} className="absolute right-3 top-3" />
          {data.availabilityChecked && !quoteError && (
            <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-[4px] bg-asphalt/80 px-2 py-1 text-[11.5px] font-medium text-ivory backdrop-blur-sm">
              <span className="size-1.5 rounded-full bg-[#7fd18b]" aria-hidden /> Available for your dates
            </span>
          )}
        </div>
      </ViewTransition>

      <div className="pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="min-w-0 font-heading text-[18px] leading-tight text-asphalt">
            <Link
              href={vehicleHref(vehicle.slug, search)}
              className="outline-none after:absolute after:inset-0 after:rounded-[8px] focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-expedition"
            >
              {vehicle.make} {vehicle.model}
            </Link>
          </h3>
          {data.rating && (
            <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[13px]" aria-label={`Rated ${data.rating.average.toFixed(1)} out of 5 from ${data.rating.count} reviews`}>
              <Star className="size-3.5 fill-expedition text-expedition" aria-hidden /> {data.rating.average.toFixed(1)} ({data.rating.count})
            </span>
          )}
          {vehicle.year && <span className="shrink-0 font-mono text-[11.5px] text-olive-ink tabular">{vehicle.year}</span>}
        </div>

        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px] text-olive-ink">
          <span className="inline-flex items-center gap-1">
            {verified && <BadgeCheck className="size-3.5 text-alpine" aria-label="Verified partner" />}
            {partnerName}
          </span>
          {pickupArea && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3 text-olive" aria-hidden />
              {placeLabel(pickupArea, pickupTown)}
            </span>
          )}
          {data.distanceKm != null && (
            <span className="font-mono text-[11.5px] tabular" title="Straight-line distance from you">
              ~{formatKm(data.distanceKm)}
            </span>
          )}
        </p>

        {specs.length > 0 && (
          <p className="mt-2.5 font-mono text-[11px] uppercase tracking-[0.06em] text-asphalt/70">
            {specs.join("  ·  ")}
          </p>
        )}

        <p className="mt-2 text-[12.5px] text-olive-ink">
          {[
            vehicle.includedKmPerDay == null ? "No km limit" : `${vehicle.includedKmPerDay} km a day included`,
            vehicle.pickupMethods.includes("hotel_delivery") && (vehicle.deliveryChargePaise > 0 ? `delivery ${formatPaise(vehicle.deliveryChargePaise)}` : "free delivery"),
            "free cancellation up to 24 h before",
          ]
            .filter(Boolean)
            .join(", ")}
        </p>

        <div className="mt-3.5 flex items-end justify-between gap-3 border-t border-asphalt/10 pt-3">
          <div>
            <p className="text-asphalt">
              <span className="font-heading text-[20px] tabular">{formatPaise(vehicle.dailyRatePaise)}</span>
              <span className="ml-1 text-[13px] text-olive-ink">/ day</span>
            </p>
            {quote ? (
              <p className="mt-0.5 text-[12.5px] text-asphalt/80">
                <span className="font-semibold tabular">{formatPaise(quote.subtotalPaise)}</span> rental ·{" "}
                {formatDuration(quote.hours)}
              </p>
            ) : quoteError ? (
              <p className="mt-0.5 text-[12.5px] text-expedition-ink">{quoteError.replace("This vehicle requires a", "Needs a")}</p>
            ) : null}
          </div>
          <p className="text-right text-[11.5px] leading-snug text-olive-ink">
            Refundable deposit
            <br />
            <span className="tabular text-asphalt/75">{formatPaise(vehicle.securityDepositPaise)}</span>
          </p>
        </div>
      </div>
    </article>
  );
}

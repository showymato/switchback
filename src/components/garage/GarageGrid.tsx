"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { clearGarage, useGarage, type GarageList } from "@/lib/garage";
import { getGarageVehiclesAction } from "@/server/actions/garage";
import { VehicleCard, type VehicleCardData } from "@/components/vehicles/VehicleCard";
import { CardSkeleton } from "@/components/results/ResultsSkeleton";

/**
 * Renders the listings in one browser-side list. Listings that were unpublished since
 * they were saved simply drop out — we never show stale prices for them.
 */
export function GarageGrid({
  list,
  exclude,
  title,
  limit,
  emptyState,
  clearable = false,
  columns = "sm:grid-cols-2 lg:grid-cols-3",
}: {
  list: GarageList;
  exclude?: string;
  title?: string;
  limit?: number;
  emptyState?: React.ReactNode;
  clearable?: boolean;
  columns?: string;
}) {
  const slugs = useGarage(list).filter((s) => s !== exclude).slice(0, limit);
  const key = slugs.join(",");
  const [loaded, setLoaded] = useState<{ key: string; items: VehicleCardData[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!key) return;
    let live = true;
    getGarageVehiclesAction(key.split(","))
      .then((items) => live && setLoaded({ key, items }))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [key]);

  if (!key) return emptyState ?? null;
  const loading = loaded?.key !== key;
  const items = loaded?.items ?? [];
  if (!loading && items.length === 0 && !failed) return emptyState ?? null;

  return (
    <section aria-label={title}>
      {(title || clearable) && (
        <div className="mb-6 flex items-end justify-between gap-4">
          {title ? <h2 className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">{title}</h2> : <span />}
          {clearable && (
            <button type="button" onClick={() => clearGarage(list)} className="link-underline text-[14px] text-olive-ink">
              Clear all
            </button>
          )}
        </div>
      )}
      {failed ? (
        <p className="text-[14px] text-olive-ink">
          We couldn&apos;t load these right now.{" "}
          <Link href="/vehicles" className="link-underline text-asphalt">
            Browse all vehicles
          </Link>
        </p>
      ) : (
        <div className={`grid grid-cols-1 gap-x-6 gap-y-10 ${columns}`}>
          {loading
            ? slugs.slice(0, 3).map((s) => <CardSkeleton key={s} />)
            : items.map((item) => <VehicleCard key={item.vehicle.id} data={item} />)}
        </div>
      )}
    </section>
  );
}

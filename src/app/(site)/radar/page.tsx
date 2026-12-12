import { unstable_rethrow } from "next/navigation";
import type { Metadata } from "next";
import { RadarExperience, type RadarVehicle } from "@/components/radar/RadarExperience";
import { filtersFromSearch, getPickupAreas, searchVehicles } from "@/server/queries/vehicles";
import { parseSearch } from "@/lib/search";

export const metadata: Metadata = {
  title: "GOibex Radar — rentals on the map",
  description: "Find motorcycles, scooters, cars and 4×4s around you in Himachal on an interactive terrain map.",
};

export default async function RadarPage({ searchParams }: PageProps<"/radar">) {
  const state = parseSearch(await searchParams);

  let vehicles: RadarVehicle[] = [];
  let areas: Awaited<ReturnType<typeof getPickupAreas>> = [];
  let failed = false;
  try {
    const [results, a] = await Promise.all([searchVehicles(filtersFromSearch(state)), getPickupAreas()]);
    areas = a;
    vehicles = results.map((r) => ({
      ...r,
      images: r.images.map((i) => ({ fileKey: i.fileKey })),
    }));
  } catch (err) {
    // Let Next's own control-flow errors (dynamic rendering, notFound) through.
    unstable_rethrow(err);
    console.error("[radar] search failed", err);
    failed = true;
  }

  if (failed) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-expedition-ink">GOibex Radar</p>
        <h1 className="mt-2 font-display text-[2.2rem]">Radar is offline for a moment.</h1>
        <p className="mt-3 text-[15px] text-olive-ink">We couldn’t load rentals. Please refresh shortly — your search is kept in the address bar.</p>
      </div>
    );
  }

  return <RadarExperience vehicles={vehicles} areas={areas} state={state} />;
}

import { Suspense } from "react";
import type { Metadata } from "next";
import { VehicleResultsPage, type SearchParams } from "@/components/vehicles/VehicleResultsPage";
import { ResultsSkeleton } from "@/components/results/ResultsSkeleton";

export const metadata: Metadata = { title: "Vehicle rentals in Manali" };

// The skeleton lives in a Suspense boundary here rather than a loading.tsx: a
// segment-level loading file would also wrap /vehicles/[slug] and turn its 404s
// into streamed 200s.
export default function VehiclesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<ResultsSkeleton />}>
      <VehicleResultsPage searchParams={searchParams} title="Rentals in Manali" />
    </Suspense>
  );
}

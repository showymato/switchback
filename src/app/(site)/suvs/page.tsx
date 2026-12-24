import type { Metadata } from "next";
import { VehicleResultsPage, type SearchParams } from "@/components/vehicles/VehicleResultsPage";

export const metadata: Metadata = {
  title: "SUV & 4×4 rentals in Himachal",
  description: "Browse verified self-drive SUV rentals in Himachal with transparent pricing and refundable deposits.",
  alternates: { canonical: "/suvs" },
};

export default function SuvsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <VehicleResultsPage searchParams={searchParams} forcedCategory="suv" title="SUVs & 4×4s" formAction="/suvs" />
  );
}

import type { Metadata } from "next";
import { VehicleResultsPage, type SearchParams } from "@/components/vehicles/VehicleResultsPage";

export const metadata: Metadata = {
  title: "Scooter rentals in Himachal",
  description: "Browse verified scooter rentals in Himachal with transparent pricing and refundable deposits.",
  alternates: { canonical: "/scooters" },
};

export default function ScootersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <VehicleResultsPage searchParams={searchParams} forcedCategory="scooter" title="Scooters" formAction="/scooters" />
  );
}

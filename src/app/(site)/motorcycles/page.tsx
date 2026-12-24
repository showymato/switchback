import type { Metadata } from "next";
import { VehicleResultsPage, type SearchParams } from "@/components/vehicles/VehicleResultsPage";

export const metadata: Metadata = {
  title: "Motorcycle rentals in Himachal",
  description: "Browse verified motorcycle rentals in Himachal with transparent pricing and refundable deposits.",
  alternates: { canonical: "/motorcycles" },
};

export default function MotorcyclesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <VehicleResultsPage
      searchParams={searchParams}
      forcedCategory="motorcycle"
      title="Motorcycles"
      formAction="/motorcycles"
    />
  );
}

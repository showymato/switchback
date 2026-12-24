import { unstable_rethrow } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { BadgeCheck } from "lucide-react";
import { searchVehicles } from "@/server/queries/vehicles";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { CompareRemove } from "@/components/garage/CompareRemove";
import { formatPaise, titleCase } from "@/lib/format";
import { CATEGORY_LABEL } from "@/lib/search";
import type { VehicleCategory } from "@/db/schema";

export const metadata: Metadata = { title: "Compare vehicles", robots: { index: false } };

const SLUG_RE = /^[a-z0-9-]{1,120}$/;

export default async function ComparePage({ searchParams }: PageProps<"/compare">) {
  const raw = (await searchParams).v;
  const slugs = [...new Set((typeof raw === "string" ? raw : "").split(",").filter((s) => SLUG_RE.test(s)))].slice(0, 3);
  let rows: Awaited<ReturnType<typeof searchVehicles>> = [];
  let failed = false;
  try {
    rows = slugs.length ? await searchVehicles({ slugs }) : [];
  } catch (err) {
    // Let Next's own control-flow errors (dynamic rendering, notFound) through.
    unstable_rethrow(err);
    console.error("[compare]", err);
    failed = true;
  }
  const items = slugs.flatMap((s) => rows.filter((r) => r.vehicle.slug === s));

  const lines: { label: string; get: (r: (typeof items)[number]) => React.ReactNode }[] = [
    { label: "Price per day", get: (r) => <span className="font-heading text-[18px] tabular">{formatPaise(r.vehicle.dailyRatePaise)}</span> },
    { label: "Hourly rate", get: (r) => (r.vehicle.hourlyRatePaise ? formatPaise(r.vehicle.hourlyRatePaise) : "—") },
    { label: "Refundable deposit", get: (r) => formatPaise(r.vehicle.securityDepositPaise) },
    { label: "Minimum rental", get: (r) => `${r.vehicle.minRentalHours} h` },
    { label: "Included distance", get: (r) => (r.vehicle.includedKmPerDay != null ? `${r.vehicle.includedKmPerDay} km/day` : "Not stated") },
    { label: "Transmission", get: (r) => (r.vehicle.transmission ? titleCase(r.vehicle.transmission) : "—") },
    { label: "Seats", get: (r) => r.vehicle.seatingCapacity ?? "—" },
    { label: "Fuel", get: (r) => (r.vehicle.fuelType ? titleCase(r.vehicle.fuelType) : "—") },
    { label: "Engine", get: (r) => (r.vehicle.engineCc ? `${r.vehicle.engineCc} cc` : "—") },
    { label: "4×4", get: (r) => (r.fourByFour ? "Yes, listed by partner" : "Not listed") },
    { label: "Hotel delivery", get: (r) => (r.delivery ? `+${formatPaise(r.vehicle.deliveryChargePaise)}` : "No") },
    { label: "Pickup area", get: (r) => r.pickupArea ?? "—" },
  ];

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-28 pt-12 sm:px-6 lg:px-10">
      <h1 className="font-display text-[clamp(2.4rem,1.6rem+3vw,4.25rem)] text-asphalt">Compare</h1>
      <p className="mt-3 text-[15.5px] text-olive-ink">Up to three listings side by side, straight from what each partner has listed.</p>

      {failed ? (
        <p role="alert" className="mt-10 text-[15px] text-expedition-ink">We couldn&apos;t load these listings right now. Please try again.</p>
      ) : items.length === 0 ? (
        <div className="mt-10 rounded-[10px] bg-ivory-deep px-6 py-14 text-center">
          <p className="font-heading text-[22px] text-asphalt">Nothing to compare yet</p>
          <p className="mx-auto mt-2 max-w-sm text-[15px] text-olive-ink">Open any vehicle and choose “Compare” to add it here.</p>
          <Link href="/vehicles" className="mt-6 inline-flex h-11 items-center rounded-[6px] bg-alpine px-5 text-[15px] font-semibold text-ivory">
            Browse vehicles
          </Link>
        </div>
      ) : (
        <div className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[640px] table-fixed border-collapse text-left">
            <caption className="sr-only">Vehicle comparison</caption>
            <thead>
              <tr>
                <td className="w-[160px] lg:w-[200px]" />
                {items.map((r) => (
                  <th key={r.vehicle.id} scope="col" className="px-3 pb-6 align-top font-normal">
                    <div className="aspect-[16/10] max-w-[360px] overflow-hidden rounded-[8px] bg-ivory-deep">
                      <VehicleImage fileKey={r.images[0]?.fileKey} thumbKey={r.images[0]?.thumbKey} category={r.vehicle.category as VehicleCategory} caption={false} className="h-full w-full object-cover" />
                    </div>
                    <p className="mt-3 font-mono text-[10.5px] uppercase tracking-[0.14em] text-olive-ink">
                      {CATEGORY_LABEL[r.vehicle.category as VehicleCategory].one}
                    </p>
                    <Link href={`/vehicles/${r.vehicle.slug}`} className="mt-1 block font-heading text-[19px] text-asphalt hover:underline">
                      {r.vehicle.make} {r.vehicle.model}
                    </Link>
                    <p className="mt-1 flex items-center gap-1 text-[13.5px] text-olive-ink">
                      {r.partnerStatus === "approved" && <BadgeCheck className="size-3.5 text-alpine" aria-hidden />}
                      {r.partnerName}
                    </p>
                    <CompareRemove slug={r.vehicle.slug} slugs={slugs} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.label} className="border-t border-asphalt/10">
                  <th scope="row" className="py-3.5 pr-4 text-[13.5px] font-normal text-olive-ink">
                    {line.label}
                  </th>
                  {items.map((r) => (
                    <td key={r.vehicle.id} className="px-3 py-3.5 text-[14.5px] text-asphalt">
                      {line.get(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

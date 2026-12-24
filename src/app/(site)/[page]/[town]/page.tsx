import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VehicleCard } from "@/components/vehicles/VehicleCard";
import { TOWNS } from "@/lib/himachal";
import { LOCATION_PAGES, townSlug } from "@/lib/location-pages";
import { CATEGORY_PATH, searchHref } from "@/lib/search";
import { formatPaise } from "@/lib/format";
import { jsonLd } from "@/lib/json-ld";
import { appUrl } from "@/lib/env";
import { searchVehicles } from "@/server/queries/vehicles";

const load = cache(async (pageSlug: string, slug: string) => {
  const page = Object.hasOwn(LOCATION_PAGES, pageSlug) ? LOCATION_PAGES[pageSlug] : null;
  const town = TOWNS.find((t) => townSlug(t.name) === slug)?.name;
  if (!page || !town) return null;
  const vehicles = await searchVehicles({ category: page.category, make: page.make, model: page.model, town, sort: "price_asc" });
  return vehicles.length > 0 ? { page, town, vehicles } : null;
});

type Props = { params: Promise<{ page: string; town: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const found = await load(p.page, p.town);
  if (!found) return { title: "Page not found" };
  const { page, town, vehicles } = found;
  return {
    title: `${page.label} in ${town}`,
    description: `${vehicles.length} ${page.plural} to rent in ${town} from ${formatPaise(vehicles[0].vehicle.dailyRatePaise)} a day. See the deposit, included distance and pickup point before you book.`,
    alternates: { canonical: `/${p.page}/${p.town}` },
  };
}

export default async function LocationPage({ params }: Props) {
  const p = await params;
  const found = await load(p.page, p.town);
  if (!found) notFound();
  const { page, town, vehicles } = found;
  const deposits = vehicles.map((v) => v.vehicle.securityDepositPaise);
  const areas = [...new Set(vehicles.map((v) => v.pickupArea).filter(Boolean))];

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-24 pt-12 sm:px-6 lg:px-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "ItemList", itemListElement: vehicles.map((v, i) => ({ "@type": "ListItem", position: i + 1, url: appUrl(`/vehicles/${v.vehicle.slug}`), name: `${v.vehicle.make} ${v.vehicle.model}` })) }) }} />
      <h1 className="font-display text-[clamp(2.4rem,1.6rem+3vw,4.25rem)] text-asphalt">{page.label} in {town}</h1>
      <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-olive-ink">
        From {formatPaise(vehicles[0].vehicle.dailyRatePaise)} a day, with a refundable deposit from {formatPaise(Math.min(...deposits))}.
        {areas.length > 0 && ` Pick up in ${areas.join(", ")}.`}
      </p>
      <Link href={searchHref(CATEGORY_PATH[page.category], { town })} className="mt-6 inline-flex h-11 items-center rounded-[6px] bg-alpine px-5 text-[15px] font-semibold text-ivory">
        Check your dates
      </Link>
      <ul className="mt-12 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {vehicles.map((v) => (
          <li key={v.vehicle.id}><VehicleCard data={{ ...v, images: v.images.map((i) => ({ fileKey: i.fileKey, thumbKey: i.thumbKey })) }} /></li>
        ))}
      </ul>
      <p className="mt-14 max-w-[62ch] text-[15px] text-olive-ink">
        Before you book, read what you need to <Link href="/rental-requirements" className="underline underline-offset-4">collect a vehicle</Link> and our guide to <Link href="/field-guide/permits-and-road-status" className="underline underline-offset-4">permits and road status</Link>.
      </p>
    </div>
  );
}

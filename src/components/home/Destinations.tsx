import Link from "next/link";
import { DISTRICTS } from "@/lib/himachal";
import type { AreaOption } from "@/components/search/BookingModule";

/** Every town GOibex covers, by district, with its live vehicle count. */
export function Destinations({ areas }: { areas: AreaOption[] }) {
  const count = (town: string) => areas.filter((a) => a.town === town).reduce((n, a) => n + a.vehicleCount, 0);
  return (
    <section aria-labelledby="destinations-title" className="mx-auto max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10">
      <h2 id="destinations-title" className="font-display text-[clamp(2.2rem,4.6vw,3.8rem)]">
        Across Himachal.
      </h2>
      <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-olive-ink">
        All 12 districts are open to rental partners. Towns with vehicles ready to book show a count; the rest are waiting
        for their first partner.
      </p>
      <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
        {DISTRICTS.map((d) => (
          <div key={d.district} className="border-t border-asphalt/10 pt-4">
            <h3 className="text-[13px] text-olive-ink">{d.district}</h3>
            <ul className="mt-2 space-y-1">
              {d.towns.map((t) => (
                <li key={t}>
                  <Link
                    href={`/vehicles?town=${encodeURIComponent(t)}`}
                    className="inline-flex flex-wrap items-baseline gap-x-2 py-1 text-[16px] font-medium text-asphalt underline-offset-4 hover:underline"
                  >
                    {t}
                    {count(t) > 0 && (
                      <span className="text-[13px] font-normal text-alpine tabular">
                        {count(t)} {count(t) === 1 ? "vehicle" : "vehicles"}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

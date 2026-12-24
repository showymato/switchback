import Link from "next/link";
import { DISTRICTS, TOWNS } from "@/lib/himachal";
import type { AreaOption } from "@/components/search/BookingModule";
import type { TownStatus } from "@/server/queries/vehicles";

const LABEL: Record<Exclude<TownStatus, "available">, string> = {
  paused: "Unavailable today",
  onboarding: "Partner joining",
  upcoming: "Not open yet",
};

/** Towns you can rent in today come first; the rest are listed with what is actually true of them. */
export function Destinations({ areas, statuses }: { areas: AreaOption[]; statuses: Map<string, TownStatus> }) {
  const count = (town: string) => areas.filter((a) => a.town === town).reduce((n, a) => n + a.vehicleCount, 0);
  const open = TOWNS.filter((t) => count(t.name) > 0).sort((a, b) => count(b.name) - count(a.name));
  return (
    <section aria-labelledby="destinations-title" className="mx-auto max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10">
      <h2 id="destinations-title" className="font-display text-[clamp(2.2rem,4.6vw,3.8rem)]">Where you can start.</h2>
      {open.length > 0 ? (
        <ul className="mt-10 grid border-t border-asphalt/10 sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
          {open.map((t) => (
            <li key={t.name} className="border-b border-asphalt/10">
              <Link href={`/vehicles?town=${encodeURIComponent(t.name)}`} className="group flex items-baseline justify-between gap-4 py-5">
                <span>
                  <span className="font-heading text-[24px] text-asphalt underline-offset-4 group-hover:underline">{t.name}</span>
                  <span className="mt-0.5 block text-[14px] text-olive-ink">{t.district} district</span>
                </span>
                <span className="shrink-0 text-[15px] text-alpine tabular">{count(t.name)} {count(t.name) === 1 ? "vehicle" : "vehicles"}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 max-w-xl text-[16px] text-olive-ink">No town has a vehicle ready today. Open one below and we’ll email you when that changes.</p>
      )}
      <details className="group mt-10">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-[16px] font-semibold text-alpine underline-offset-4 hover:underline">Looking somewhere else in Himachal?</summary>
        <p className="mt-2 max-w-xl text-[15px] text-olive-ink">Open a town to be told when it has vehicles, or to request one.</p>
        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {DISTRICTS.map((d) => {
            const towns = d.towns.filter((t) => count(t) === 0);
            if (towns.length === 0) return null;
            return (
              <div key={d.district} className="border-t border-asphalt/10 pt-4">
                <h3 className="text-[14px] text-olive-ink">{d.district}</h3>
                <ul className="mt-2">
                  {towns.map((t) => {
                    const status = statuses.get(t) ?? "upcoming";
                    return (
                      <li key={t}>
                        <Link href={`/vehicles?town=${encodeURIComponent(t)}`} className="block py-1.5 text-[16px] font-medium text-asphalt underline-offset-4 hover:underline">
                          {t}
                          <span className="block text-[13px] font-normal text-olive-ink">{LABEL[status === "available" ? "paused" : status]}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </details>
    </section>
  );
}

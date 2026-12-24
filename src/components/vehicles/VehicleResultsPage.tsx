import { unstable_rethrow } from "next/navigation";
import Link from "next/link";
import { List, Map as MapIcon, X } from "lucide-react";
import { VehicleCard } from "./VehicleCard";
import { BookingModule } from "@/components/search/BookingModule";
import { ResultsFilters, SortSelect } from "@/components/results/ResultsFilters";
import { LocationRequest } from "@/components/site/LocationRequest";
import { track } from "@/server/services/analytics";
import { filtersFromSearch, getListedMakes, getPickupAreas, searchVehicles } from "@/server/queries/vehicles";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  dateProblem,
  durationHours,
  formatDuration,
  parseSearch,
  searchHref,
  type Category,
  type SearchState,
} from "@/lib/search";
import { formatDay, splitDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

const NO_MORE_FILTERS = { fuel: undefined, make: undefined, maxDeposit: undefined, maxTotal: undefined, minEngine: undefined, minYear: undefined, minKm: undefined, minRating: undefined } satisfies Partial<SearchState>;

export type SearchParams = Record<string, string | string[] | undefined>;

function Chip({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      className="group inline-flex h-8 items-center gap-1.5 rounded-full border border-asphalt/15 bg-card pl-3 pr-2 text-[13px] font-medium text-asphalt transition-colors hover:border-asphalt/40"
    >
      {children}
      <X className="size-3.5 text-olive transition-colors group-hover:text-asphalt" aria-hidden />
      <span className="sr-only">Remove filter</span>
    </Link>
  );
}

export async function VehicleResultsPage({
  searchParams,
  forcedCategory,
  title,
  formAction = "/vehicles",
}: {
  searchParams: Promise<SearchParams>;
  forcedCategory?: Category;
  title: string;
  formAction?: string;
}) {
  const sp = await searchParams;
  const parsed = parseSearch(sp);
  const state: SearchState = { ...parsed, category: forcedCategory ?? parsed.category };
  const basePath = formAction;
  // Links built from `state` on a forced-category page must not repeat the category.
  const linkState = (s: SearchState): SearchState => (forcedCategory ? { ...s, category: undefined } : s);
  const href = (patch: Partial<SearchState>) => searchHref(basePath, linkState({ ...state, ...patch }));

  track("search", { town: state.town, category: state.category });
  const hours = durationHours(state.startsAt, state.endsAt);
  const badDates = dateProblem(state.startsAt, state.endsAt);
  const dateRangeInvalid = badDates !== null;

  let results: Awaited<ReturnType<typeof searchVehicles>> = [];
  let areas: Awaited<ReturnType<typeof getPickupAreas>> = [];
  let makes: string[] = [];
  let loadError = false;
  try {
    [results, areas, makes] = await Promise.all([
      dateRangeInvalid ? Promise.resolve([]) : searchVehicles(filtersFromSearch(state)),
      getPickupAreas(),
      getListedMakes(state.category),
    ]);
  } catch (err) {
    // Let Next's own control-flow errors (dynamic rendering, notFound) through.
    unstable_rethrow(err);
    console.error("[results] search failed", err);
    loadError = true;
  }

  const chips: { label: string; href: string }[] = [];
  if (state.town) chips.push({ label: state.town, href: href({ town: undefined, area: undefined }) });
  if (state.area) chips.push({ label: state.area, href: href({ area: undefined }) });
  if (state.near) chips.push({ label: "Near you", href: href({ near: undefined, sort: undefined }) });
  if (state.minPrice != null || state.maxPrice != null)
    chips.push({
      label:
        state.minPrice != null && state.maxPrice != null
          ? `₹${state.minPrice.toLocaleString("en-IN")} – ₹${state.maxPrice.toLocaleString("en-IN")}`
          : state.minPrice != null
            ? `From ₹${state.minPrice.toLocaleString("en-IN")}`
            : `Up to ₹${state.maxPrice!.toLocaleString("en-IN")}`,
      href: href({ minPrice: undefined, maxPrice: undefined }),
    });
  if (state.transmission) chips.push({ label: state.transmission === "manual" ? "Manual" : "Automatic", href: href({ transmission: undefined }) });
  if (state.minSeats != null) chips.push({ label: `${state.minSeats}+ seats`, href: href({ minSeats: undefined }) });
  if (state.fourByFour) chips.push({ label: "4×4", href: href({ fourByFour: undefined }) });
  if (state.delivery) chips.push({ label: "Hotel delivery", href: href({ delivery: undefined }) });
  const more: [keyof SearchState, (v: number | string) => string][] = [
    ["fuel", (v) => String(v)[0].toUpperCase() + String(v).slice(1)],
    ["make", String],
    ["maxDeposit", (v) => `Deposit up to ₹${v.toLocaleString("en-IN")}`],
    ["maxTotal", (v) => `Trip up to ₹${v.toLocaleString("en-IN")}`],
    ["minEngine", (v) => `${v} cc or more`],
    ["minYear", (v) => `${v} or newer`],
    ["minKm", (v) => `${v}+ km a day`],
    ["minRating", (v) => `Rated ${v}+`],
  ];
  for (const [key, label] of more) {
    const value = state[key] as number | string | undefined;
    if (value != null) chips.push({ label: label(value), href: href({ [key]: undefined }) });
  }
  const filterCount = chips.length;
  const noneListed = !loadError && areas.length === 0;
  const townEmpty = !loadError && Boolean(state.town) && !areas.some((a) => a.town === state.town);

  const start = splitDateTime(state.startsAt).day;
  const end = splitDateTime(state.endsAt).day;
  const dateSummary =
    start && end && hours != null
      ? `${formatDay(start)} – ${formatDay(end)} · ${formatDuration(hours)}`
      : "Any dates. Add yours to check availability";

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-24 pt-8 sm:px-6 lg:px-10 lg:pt-10">
      {/* ------------------------------------------------------- heading */}
      <div className="flex flex-col gap-1">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">
          {state.near ? "Himachal · Near you" : `${state.town ?? "Himachal"} · ${state.area ?? "All pickup areas"}`}
        </p>
        <h1 className="font-display text-[clamp(2rem,4.2vw,3.4rem)] text-asphalt">
          {title} in {state.town ?? "Himachal"}
        </h1>
        <p className="mt-1 text-[14px] text-olive-ink">{dateSummary}</p>
      </div>

      {/* ------------------------------------------------------- persistent search */}
      <div className="mt-6">
        <BookingModule
          variant="compact"
          areas={areas}
          initial={linkState(state)}
          action={basePath}
          showCategories={false}
        />
      </div>

      {/* ------------------------------------------------------- category tabs */}
      <nav aria-label="Vehicle category" className="scrollbar-none -mx-4 mt-6 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {[undefined, ...CATEGORIES].map((c) => {
          const active = state.category === c;
          const tabHref = c
            ? searchHref("/vehicles", { ...state, category: c, fourByFour: c === "suv" ? state.fourByFour : undefined })
            : searchHref("/vehicles", { ...state, category: undefined });
          return (
            <Link
              key={c ?? "all"}
              href={tabHref}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative inline-flex h-10 shrink-0 items-center rounded-[6px] px-4 text-[14px] font-medium transition-colors",
                active ? "bg-asphalt text-ivory" : "text-asphalt/75 hover:bg-asphalt/[0.05] hover:text-asphalt"
              )}
            >
              {c ? CATEGORY_LABEL[c].many : "All vehicles"}
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[260px_1fr]">
        <ResultsFilters
          state={linkState(state)}
          areas={areas}
          makes={makes}
          basePath={basePath}
          forcedCategory={Boolean(forcedCategory)}
          activeCount={filterCount}
        />

        <section aria-labelledby="results-heading" className="min-w-0">
          {/* toolbar */}
          <div className="flex flex-wrap items-center gap-3 border-b border-asphalt/10 pb-4">
            <h2 id="results-heading" className="mr-auto text-[14px] text-olive-ink" aria-live="polite">
              {loadError ? (
                "Results unavailable"
              ) : (
                <>
                  <span className="font-semibold text-asphalt tabular">{results.length}</span>{" "}
                  {results.length === 1 ? "vehicle" : "vehicles"}
                  {hours != null ? " available for your dates" : " listed"}
                </>
              )}
            </h2>
            <SortSelect state={linkState(state)} basePath={basePath} nearKnown={Boolean(state.near)} />
            <div className="inline-flex rounded-[6px] border border-asphalt/15 bg-card p-0.5" role="group" aria-label="View">
              <span className="inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-asphalt px-3 text-[13.5px] font-medium text-ivory" aria-current="true">
                <List className="size-4" aria-hidden /> List
              </span>
              <Link
                href={searchHref("/radar", state)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[4px] px-3 text-[13.5px] font-medium text-asphalt hover:bg-ivory-deep"
              >
                <MapIcon className="size-4" aria-hidden /> Map
              </Link>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {chips.map((c) => (
                <Chip key={c.label} href={c.href}>
                  {c.label}
                </Chip>
              ))}
              <Link
                href={href({ town: undefined, area: undefined, near: undefined, minPrice: undefined, maxPrice: undefined, transmission: undefined, minSeats: undefined, fourByFour: undefined, delivery: undefined, sort: undefined, ...NO_MORE_FILTERS })}
                scroll={false}
                className="ml-1 text-[13px] font-medium text-olive-ink underline underline-offset-4 hover:text-asphalt"
              >
                Clear all
              </Link>
            </div>
          )}

          {dateRangeInvalid && (
            <p role="alert" className="mt-5 rounded-[8px] border border-expedition/40 bg-expedition/10 px-4 py-3 text-[14px] text-asphalt">
              {badDates}
            </p>
          )}

          {loadError ? (
            <div className="mt-8 rounded-[10px] border border-asphalt/10 bg-card p-10 text-center">
              <p className="font-heading text-[20px]">We couldn’t load vehicles right now.</p>
              <p className="mx-auto mt-2 max-w-md text-[14px] text-olive-ink">
                This is on our side, not yours. Please refresh in a moment — your search is saved in the address bar.
              </p>
            </div>
          ) : results.length === 0 && !dateRangeInvalid ? (
            <div className="relative isolate mt-8 overflow-hidden rounded-[10px] border border-asphalt/10 bg-card px-6 py-14 text-center sm:px-10">
              <div aria-hidden className="contours absolute inset-0 -z-10 text-alpine opacity-[0.06]" />
              <p className="font-display text-[clamp(1.6rem,3vw,2.2rem)]">{townEmpty ? `No vehicles in ${state.town} yet.` : noneListed ? "No vehicles listed yet." : "Nothing matches yet."}</p>
              <p className="mx-auto mt-3 max-w-md text-[14.5px] text-olive-ink">
                {noneListed && !state.town
                  ? "We’re signing up rental partners across Himachal. Choose a pickup town above and we can email you when one opens there."
                  : townEmpty
                  ? "No rental partner is live here today. Look elsewhere in Himachal, or leave your email below and we’ll tell you when that changes."
                  : hours != null
                  ? "Every vehicle that fits these filters is booked or unavailable for those dates. Try one of these:"
                  : "No listed vehicle fits all of these filters. Try one of these:"}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {hours != null && !noneListed && (
                  <Link href={href({ startsAt: undefined, endsAt: undefined })} className="inline-flex h-10 items-center rounded-[6px] border border-asphalt/15 px-4 text-[14px] font-medium hover:border-asphalt/40">
                    Browse without dates
                  </Link>
                )}
                {state.category && !noneListed && (
                  <Link href={searchHref("/vehicles", { ...state, category: undefined, fourByFour: undefined })} className="inline-flex h-10 items-center rounded-[6px] border border-asphalt/15 px-4 text-[14px] font-medium hover:border-asphalt/40">
                    All categories
                  </Link>
                )}
                {(state.town || state.area || state.near) && !noneListed && (
                  <Link href={href({ town: undefined, area: undefined, near: undefined, sort: undefined })} className="inline-flex h-10 items-center rounded-[6px] border border-asphalt/15 px-4 text-[14px] font-medium hover:border-asphalt/40">
                    All of Himachal
                  </Link>
                )}
                {(townEmpty || noneListed) && (
                  <Link href="/partner" className="inline-flex h-10 items-center rounded-[6px] bg-alpine px-4 text-[14px] font-semibold text-ivory">
                    List your vehicles
                  </Link>
                )}
                {filterCount > 0 && !townEmpty && !noneListed && (
                  <Link href={href({ minPrice: undefined, maxPrice: undefined, transmission: undefined, minSeats: undefined, fourByFour: undefined, delivery: undefined, ...NO_MORE_FILTERS })} className="inline-flex h-10 items-center rounded-[6px] bg-alpine px-4 text-[14px] font-semibold text-ivory">
                    Clear filters
                  </Link>
                )}
              </div>
              {townEmpty && state.town && (
                <div className="mx-auto mt-10 max-w-lg border-t border-asphalt/10 pt-8 text-left">
                  <LocationRequest town={state.town} category={state.category} startsOn={start} endsOn={end} />
                </div>
              )}
            </div>
          ) : (
            <ul className="mt-6 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((item, i) => (
                <li key={item.vehicle.id}>
                  <VehicleCard
                    data={{ ...item, images: item.images.map((img) => ({ fileKey: img.fileKey, thumbKey: img.thumbKey })) }}
                    search={state}
                    priority={i < 3}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { searchHref, type SearchState } from "@/lib/search";
import { getTown } from "@/lib/himachal";
import { cn } from "@/lib/utils";

export interface FilterArea {
  town: string;
  area: string;
  vehicleCount: number;
}

const PRICE_PRESETS: { label: string; min?: number; max?: number }[] = [
  { label: "Any price" },
  { label: "Under ₹1,000", max: 1000 },
  { label: "₹1,000 – ₹2,500", min: 1000, max: 2500 },
  { label: "₹2,500+", min: 2500 },
];

function Segmented<T extends string | number | undefined>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="font-mono text-[10px] uppercase tracking-[0.16em] text-olive-ink">{label}</legend>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={String(o.value ?? "any")}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(o.value)}
              className={cn(
                "h-9 rounded-[6px] border px-3 text-[13.5px] font-medium transition-colors duration-150",
                active
                  ? "border-alpine bg-alpine text-ivory"
                  : "border-asphalt/15 bg-card text-asphalt hover:border-asphalt/35"
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-[14px] font-medium text-asphalt">{label}</span>
        <span className="block text-[12.5px] leading-snug text-olive-ink">{hint}</span>
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="h-6 w-10 rounded-full bg-asphalt/15 transition-colors duration-200 peer-checked:bg-alpine peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-expedition" />
        <span className="absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[var(--ease-out)] peer-checked:translate-x-4" />
      </span>
    </label>
  );
}

function FilterPanel({
  state,
  areas,
  forcedCategory,
  onChange,
}: {
  state: SearchState;
  areas: FilterArea[];
  forcedCategory: boolean;
  onChange: (patch: Partial<SearchState>) => void;
}) {
  const presetIndex = PRICE_PRESETS.findIndex((p) => p.min === state.minPrice && p.max === state.maxPrice);
  // "All", then each town with vehicles; the chosen town also lists its pickup areas.
  const towns = [...new Set([...areas.map((a) => a.town), ...(state.town ? [state.town] : [])])].sort();
  const total = (list: FilterArea[]) => list.reduce((n, a) => n + a.vehicleCount, 0);
  const places = [
    { town: undefined as SearchState["town"], area: undefined as string | undefined, vehicleCount: total(areas) },
    ...towns.flatMap((name) => {
      const town = getTown(name)?.name;
      if (!town) return [];
      const inTown = areas.filter((a) => a.town === town);
      return [
        { town, area: undefined as string | undefined, vehicleCount: total(inTown) },
        ...(state.town === town ? inTown.map((a) => ({ town, area: a.area as string | undefined, vehicleCount: a.vehicleCount })) : []),
      ];
    }),
  ];

  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="font-mono text-[10px] uppercase tracking-[0.16em] text-olive-ink">Price per day</legend>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((p, i) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={presetIndex === i}
              onClick={() => onChange({ minPrice: p.min, maxPrice: p.max })}
              className={cn(
                "h-9 rounded-[6px] border px-3 text-[13.5px] font-medium transition-colors duration-150",
                presetIndex === i
                  ? "border-alpine bg-alpine text-ivory"
                  : "border-asphalt/15 bg-card text-asphalt hover:border-asphalt/35"
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["minPrice", "maxPrice"] as const).map((key) => (
            <label key={key} className="block">
              <span className="sr-only">{key === "minPrice" ? "Minimum" : "Maximum"} price per day</span>
              <span className="flex h-10 items-center rounded-[6px] border border-asphalt/15 bg-card px-3 focus-within:border-alpine">
                <span className="text-[13px] text-olive-ink">₹</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={100}
                  placeholder={key === "minPrice" ? "Min" : "Max"}
                  defaultValue={state[key] ?? ""}
                  key={`${key}-${state[key] ?? ""}`}
                  onBlur={(e) => {
                    const v = e.target.value === "" ? undefined : Math.max(0, Math.round(Number(e.target.value)));
                    if (v !== state[key]) onChange({ [key]: v });
                  }}
                  onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                  className="w-full bg-transparent pl-1 text-[14px] tabular outline-none"
                />
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <Segmented
        label="Transmission"
        value={state.transmission}
        options={[
          { value: undefined, label: "Any" },
          { value: "manual", label: "Manual" },
          { value: "automatic", label: "Automatic" },
        ]}
        onChange={(v) => onChange({ transmission: v })}
      />

      <Segmented
        label="Seats"
        value={state.minSeats}
        options={[
          { value: undefined, label: "Any" },
          { value: 2, label: "2+" },
          { value: 4, label: "4+" },
          { value: 5, label: "5+" },
        ]}
        onChange={(v) => onChange({ minSeats: v })}
      />

      {places.length > 1 && (
        <fieldset>
          <legend className="font-mono text-[10px] uppercase tracking-[0.16em] text-olive-ink">Pickup town</legend>
          <div className="mt-2.5 space-y-0.5">
            {places.map((a) => {
              const active = !state.near && state.town === a.town && state.area === a.area;
              return (
                <label
                  key={`${a.town ?? "all"}/${a.area ?? ""}`}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-[6px] px-2 py-2 hover:bg-ivory-deep", a.area && "pl-7")}
                >
                  <input
                    type="radio"
                    name="area"
                    checked={active}
                    onChange={() => onChange({ town: a.town, area: a.area, near: undefined, sort: state.sort === "distance" ? undefined : state.sort })}
                    className="size-4 accent-[var(--alpine)]"
                  />
                  <span className="flex-1 text-[14px] text-asphalt">{a.area ?? a.town ?? "All of Himachal"}</span>
                  <span className="font-mono text-[11px] text-olive-ink tabular">{a.vehicleCount}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="space-y-4 border-t border-asphalt/10 pt-6">
        {!forcedCategory || state.category === "suv" ? (
          <Toggle
            label="4×4 capability"
            hint="Only vehicles whose partner lists 4×4 / 4WD"
            checked={Boolean(state.fourByFour)}
            onChange={(v) => onChange({ fourByFour: v || undefined })}
          />
        ) : null}
        <Toggle
          label="Hotel delivery"
          hint="Partner can bring it to you — charge shown on the vehicle"
          checked={Boolean(state.delivery)}
          onChange={(v) => onChange({ delivery: v || undefined })}
        />
      </div>
    </div>
  );
}

export function ResultsFilters({
  state,
  areas,
  basePath,
  forcedCategory = false,
  activeCount,
}: {
  state: SearchState;
  areas: FilterArea[];
  basePath: string;
  forcedCategory?: boolean;
  activeCount: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [sheetOpen, setSheetOpen] = useState(false);

  function apply(patch: Partial<SearchState>) {
    const next = { ...state, ...patch };
    startTransition(() => router.replace(searchHref(basePath || pathname, next), { scroll: false }));
  }

  return (
    <>
      <aside aria-label="Filters" className={cn("hidden lg:block", pending && "opacity-70 transition-opacity")}>
        <div className="sticky top-[calc(var(--header-h)+24px)] max-h-[calc(100svh-var(--header-h)-48px)] overflow-y-auto pb-8 pr-2">
          <FilterPanel state={state} areas={areas} forcedCategory={forcedCategory} onChange={apply} />
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="inline-flex h-10 items-center gap-2 rounded-[6px] border border-asphalt/15 bg-card px-4 text-[14px] font-medium lg:hidden"
      >
        <SlidersHorizontal className="size-4" aria-hidden /> Filters
        {activeCount > 0 && (
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-alpine text-[11px] text-ivory">
            {activeCount}
          </span>
        )}
      </button>

      {sheetOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-asphalt/40" onClick={() => setSheetOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88svh] flex-col rounded-t-[14px] bg-ivory shadow-2xl">
            <div className="flex items-center justify-between border-b border-asphalt/10 px-5 py-4">
              <p className="font-heading text-[18px]">Filters</p>
              <button type="button" onClick={() => setSheetOpen(false)} aria-label="Close filters" className="inline-flex size-9 items-center justify-center rounded-full hover:bg-ivory-deep">
                <X className="size-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-6">
              <FilterPanel state={state} areas={areas} forcedCategory={forcedCategory} onChange={apply} />
            </div>
            <div className="flex gap-3 border-t border-asphalt/10 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() =>
                  apply({ minPrice: undefined, maxPrice: undefined, transmission: undefined, minSeats: undefined, fourByFour: undefined, delivery: undefined, town: undefined, area: undefined })
                }
                className="h-12 flex-1 rounded-[6px] border border-asphalt/15 text-[15px] font-medium"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="h-12 flex-[2] rounded-[6px] bg-alpine text-[15px] font-semibold text-ivory"
              >
                {pending ? "Updating…" : "Show results"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function SortSelect({ state, basePath, nearKnown }: { state: SearchState; basePath: string; nearKnown: boolean }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  return (
    <label className="inline-flex items-center gap-2 text-[13.5px] text-olive-ink">
      <span className="hidden sm:inline">Sort</span>
      <select
        value={state.sort ?? "recommended"}
        onChange={(e) =>
          startTransition(() =>
            router.replace(searchHref(basePath, { ...state, sort: e.target.value as SearchState["sort"] }), { scroll: false })
          )
        }
        className="h-10 rounded-[6px] border border-asphalt/15 bg-card px-3 text-[14px] font-medium text-asphalt"
      >
        <option value="recommended">Recommended</option>
        <option value="price_asc">Price: low to high</option>
        <option value="price_desc">Price: high to low</option>
        {nearKnown && <option value="distance">Distance from you</option>}
      </select>
    </label>
  );
}

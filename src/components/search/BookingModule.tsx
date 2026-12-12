"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState, useTransition } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, CalendarDays, Check, Crosshair, Loader2, MapPin, Search, Truck } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { VehicleGlyph } from "@/components/brand/VehicleGlyph";
import { RangeCalendar } from "./RangeCalendar";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  durationHours,
  formatDuration,
  searchHref,
  type Category,
  type SearchState,
} from "@/lib/search";
import {
  formatDay,
  formatTime,
  nowIstMinutes,
  splitDateTime,
  TIME_SLOTS,
  timeToMinutes,
  todayIst,
  type DayKey,
} from "@/lib/dates";
import { useMediaQuery } from "@/lib/use-media";
import { placeLabel, TOWNS, type Town } from "@/lib/himachal";
import { cn } from "@/lib/utils";

export interface AreaOption {
  town: string;
  area: string;
  vehicleCount: number;
  deliveryCount: number;
}

type Variant = "hero" | "compact";

export function requestLocation(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Your browser can't share a location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? "Location access was declined. Showing all of Himachal instead."
              : "We couldn't get your location. Showing all of Himachal instead."
          )
        ),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  });
}

const CATEGORY_TABS: { value: Category | "all"; label: string }[] = [
  { value: "all", label: "All vehicles" },
  ...CATEGORIES.map((c) => ({ value: c, label: c === "suv" ? "4×4 / SUVs" : CATEGORY_LABEL[c].many })),
];

export function BookingModule({
  areas,
  initial = {},
  variant = "hero",
  action = "/vehicles",
  showCategories = variant === "hero",
}: {
  areas: AreaOption[];
  initial?: SearchState;
  variant?: Variant;
  /** Where "Find my ride" navigates. */
  action?: string;
  showCategories?: boolean;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const twoMonths = useMediaQuery("(min-width: 640px)", true);
  const [pending, startTransition] = useTransition();
  const formId = useId();

  const init = {
    start: splitDateTime(initial.startsAt),
    end: splitDateTime(initial.endsAt),
  };
  const [category, setCategory] = useState<Category | "all">(initial.category ?? "all");
  const [town, setTown] = useState<Town | undefined>(initial.town);
  const [area, setArea] = useState<string | undefined>(initial.area);
  const [near, setNear] = useState<SearchState["near"]>(initial.near);
  const [delivery, setDelivery] = useState(Boolean(initial.delivery));
  const [startDay, setStartDay] = useState<DayKey | undefined>(init.start.day);
  const [endDay, setEndDay] = useState<DayKey | undefined>(init.end.day);
  const [startTime, setStartTime] = useState(init.start.time ?? "10:00");
  const [endTime, setEndTime] = useState(init.end.time ?? "10:00");
  const [locOpen, setLocOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startsAt = startDay ? `${startDay}T${startTime}` : undefined;
  const endsAt = endDay ? `${endDay}T${endTime}` : undefined;
  const hours = durationHours(startsAt, endsAt);
  const deliveryOffered = areas.some((a) => a.deliveryCount > 0);

  // Every town GOibex covers, those with vehicles first, each followed by its pickup areas.
  const places = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (...names: string[]) => names.some((n) => n.toLowerCase().includes(q));
    return TOWNS.map((t) => {
      const inTown = areas.filter((a) => a.town === t.name);
      return { ...t, inTown, count: inTown.reduce((n, a) => n + a.vehicleCount, 0) };
    })
      .sort((a, b) => Number(b.count > 0) - Number(a.count > 0) || a.name.localeCompare(b.name))
      .flatMap((t) => {
        const townMatches = matches(t.name, t.district);
        const shownAreas = t.inTown.filter((a) => townMatches || matches(a.area));
        if (!townMatches && shownAreas.length === 0) return [];
        return [
          { town: t.name as Town, area: undefined as string | undefined, label: t.name as string, hint: `${t.district} district`, count: t.count },
          ...shownAreas.map((a) => ({ town: t.name as Town, area: a.area as string | undefined, label: a.area, hint: "", count: a.vehicleCount })),
        ];
      });
  }, [areas, query]);

  // Time slots already in the past today (IST) are not offered for a same-day pickup.
  const today = todayIst();
  const minStartMinutes = startDay === today ? nowIstMinutes() + 30 : -1;
  const startSlots = TIME_SLOTS.filter((t) => timeToMinutes(t) >= minStartMinutes);
  const endSlots = TIME_SLOTS.filter(
    (t) => !(startDay && endDay === startDay) || timeToMinutes(t) > timeToMinutes(startTime)
  );

  const locationLabel = near ? "Near you" : placeLabel(area, town) || "All of Himachal";

  function validate(): string | null {
    if (startDay && !endDay) return "Choose a return date to check availability.";
    if (startDay && startDay === today && timeToMinutes(startTime) < nowIstMinutes()) {
      return "That pickup time has already passed — choose a later time.";
    }
    if (startsAt && endsAt && hours == null) return "Return must be after pickup.";
    return null;
  }

  function buildState(): SearchState {
    return {
      ...(variant === "compact" ? initial : {}),
      category: category === "all" ? undefined : category,
      town: near ? undefined : town,
      area: near ? undefined : area,
      near,
      delivery: delivery || undefined,
      startsAt,
      endsAt,
      sort: near ? "distance" : variant === "compact" ? initial.sort : undefined,
    };
  }

  function submit(e?: React.FormEvent, path = action) {
    e?.preventDefault();
    const problem = validate();
    setError(problem);
    if (problem) return;
    startTransition(() => router.push(searchHref(path, buildState())));
  }

  async function useMyLocation() {
    setLocating(true);
    setMessage(null);
    try {
      const pos = await requestLocation();
      setNear(pos);
      setTown(undefined);
      setArea(undefined);
      setLocOpen(false);
    } catch (err) {
      setNear(undefined);
      setMessage((err as Error).message);
    } finally {
      setLocating(false);
    }
  }

  const compact = variant === "compact";
  const fieldBase =
    "group relative flex w-full min-w-0 flex-col items-start justify-center text-left outline-none transition-colors duration-200";
  const fieldPad = compact ? "h-14 px-4" : "h-[68px] px-5";
  const labelCls = "font-mono text-[10px] uppercase tracking-[0.16em] text-olive-ink";
  const valueCls = cn("mt-1 w-full truncate font-medium text-asphalt", compact ? "text-[14px]" : "text-[15.5px]");

  return (
    <form
      id={formId}
      onSubmit={submit}
      role="search"
      aria-label="Find a rental vehicle"
      className={cn(
        "relative w-full rounded-[10px] bg-card text-asphalt",
        compact
          ? "border border-asphalt/12 shadow-[0_1px_2px_rgba(25,28,25,0.06)]"
          : "shadow-[0_30px_80px_-30px_rgba(10,20,12,0.55),0_2px_6px_rgba(10,20,12,0.08)]"
      )}
    >
      {showCategories && (
        <div className="border-b border-asphalt/10 px-2 pt-2 sm:px-3">
          <div role="radiogroup" aria-label="Vehicle category" className="scrollbar-none flex gap-1 overflow-x-auto">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCategory(tab.value)}
                  className={cn(
                    "relative flex shrink-0 items-center gap-2 rounded-t-[6px] px-3 pb-3 pt-2.5 text-[13.5px] font-medium transition-colors duration-200 sm:px-4",
                    active ? "text-asphalt" : "text-olive-ink hover:text-asphalt"
                  )}
                >
                  <VehicleGlyph
                    category={tab.value}
                    ground={false}
                    strokeWidth={2.4}
                    className={cn(
                      "h-[18px] w-9 transition-colors duration-200",
                      active ? "text-alpine" : "text-olive"
                    )}
                  />
                  {tab.label}
                  {active && (
                    <motion.span
                      layoutId={`cat-underline-${formId}`}
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 38 }}
                      className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-expedition"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        className={cn(
          "grid grid-cols-1 divide-y divide-asphalt/10",
          compact
            ? "md:grid-cols-[1.1fr_1.3fr_auto] md:divide-x md:divide-y-0"
            : "lg:grid-cols-[1fr_1.5fr_auto] lg:divide-x lg:divide-y-0"
        )}
      >
        {/* ------------------------------------------------ pickup location */}
        <Popover open={locOpen} onOpenChange={setLocOpen}>
          <PopoverTrigger
            className={cn(fieldBase, fieldPad, "hover:bg-ivory/60 data-[popup-open]:bg-ivory", compact ? "rounded-l-[10px]" : "lg:rounded-bl-[10px]")}
          >
            <span className={labelCls}>Pickup location</span>
            <span className={cn(valueCls, "flex items-center gap-1.5")}>
              {near ? (
                <Crosshair className="size-3.5 shrink-0 text-expedition-ink" aria-hidden />
              ) : (
                <MapPin className="size-3.5 shrink-0 text-olive" aria-hidden />
              )}
              <span className="truncate">{locationLabel}</span>
              {delivery && <span className="truncate text-olive-ink">· hotel delivery</span>}
            </span>
          </PopoverTrigger>
          <PopoverContent align="start" sideOffset={8} className="w-[min(92vw,380px)] gap-0 rounded-[10px] bg-card p-0 ring-asphalt/10">
            <div className="flex items-center gap-2 border-b border-asphalt/10 px-4">
              <Search className="size-4 text-olive" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search towns and areas"
                aria-label="Search towns and areas"
                className="h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-olive"
              />
            </div>
            <div className="max-h-[320px] overflow-y-auto p-1.5">
              <button
                type="button"
                onClick={useMyLocation}
                disabled={locating}
                className="flex w-full items-center gap-3 rounded-[6px] px-3 py-2.5 text-left hover:bg-ivory-deep"
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-expedition/15 text-expedition-ink">
                  {locating ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4" />}
                </span>
                <span className="flex-1">
                  <span className="block text-[14.5px] font-medium">Use my current location</span>
                  <span className="block text-[12.5px] text-olive-ink">Sort rentals by distance from you</span>
                </span>
                {near && <Check className="size-4 text-alpine" />}
              </button>
              {message && <p className="px-3 pb-2 text-[12.5px] text-expedition-ink" role="status">{message}</p>}
              <div className="my-1 h-px bg-asphalt/10" />
              {[
                { town: undefined as Town | undefined, area: undefined as string | undefined, label: "All of Himachal", hint: "", count: areas.reduce((n, a) => n + a.vehicleCount, 0) },
                ...places,
              ]
                .filter((o) => o.town !== undefined || !query)
                .map((o) => {
                  const active = !near && town === o.town && area === o.area;
                  return (
                    <button
                      key={`${o.town ?? "all"}/${o.area ?? ""}`}
                      type="button"
                      onClick={() => {
                        setTown(o.town);
                        setArea(o.area);
                        setNear(undefined);
                        setMessage(null);
                        setLocOpen(false);
                      }}
                      className={cn("flex w-full items-center gap-3 rounded-[6px] px-3 py-2.5 text-left hover:bg-ivory-deep", o.area && "pl-9")}
                    >
                      <MapPin className="size-4 text-olive" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className={cn("block text-[14.5px]", !o.area && "font-medium")}>{o.label}</span>
                        {o.hint && <span className="block text-[12.5px] text-olive-ink">{o.hint}</span>}
                      </span>
                      <span className="font-mono text-[11px] text-olive-ink tabular">
                        {o.count === 0 ? "None yet" : `${o.count} ${o.count === 1 ? "vehicle" : "vehicles"}`}
                      </span>
                      {active && <Check className="size-4 text-alpine" />}
                    </button>
                  );
                })}
              {query && places.length === 0 && (
                <p className="px-3 py-3 text-[13.5px] text-olive-ink">
                  We don’t cover “{query}” yet. Try a nearby town.
                </p>
              )}
            </div>
            {deliveryOffered && (
              <label className="flex cursor-pointer items-center gap-3 border-t border-asphalt/10 px-4 py-3">
                <Truck className="size-4 text-olive" aria-hidden />
                <span className="flex-1">
                  <span className="block text-[14px] font-medium">Hotel delivery</span>
                  <span className="block text-[12.5px] text-olive-ink">Only partners who deliver · charge shown per vehicle</span>
                </span>
                <input
                  type="checkbox"
                  checked={delivery}
                  onChange={(e) => setDelivery(e.target.checked)}
                  className="size-4 accent-[var(--alpine)]"
                />
              </label>
            )}
          </PopoverContent>
        </Popover>

        {/* ------------------------------------------------ dates */}
        <Popover open={dateOpen} onOpenChange={setDateOpen}>
          <PopoverTrigger className={cn(fieldBase, fieldPad, "hover:bg-ivory/60 data-[popup-open]:bg-ivory")}>
            <span className="grid w-full grid-cols-2 gap-4">
              <span className="min-w-0">
                <span className={labelCls}>Pickup</span>
                <span className={cn(valueCls, "block", !startDay && "text-olive")}>
                  {startDay ? `${formatDay(startDay, { weekday: "short", day: "numeric", month: "short" })}, ${formatTime(startTime)}` : "Add date"}
                </span>
              </span>
              <span className="min-w-0">
                <span className={labelCls}>Return</span>
                <span className={cn(valueCls, "block", !endDay && "text-olive")}>
                  {endDay ? `${formatDay(endDay, { weekday: "short", day: "numeric", month: "short" })}, ${formatTime(endTime)}` : "Add date"}
                </span>
              </span>
            </span>
          </PopoverTrigger>
          <PopoverContent
            align="center"
            sideOffset={8}
            className="w-[min(94vw,700px)] gap-0 rounded-[10px] bg-card p-0 ring-asphalt/10"
          >
            <div className="flex items-center justify-between gap-3 border-b border-asphalt/10 px-5 py-3">
              <p className="flex items-center gap-2 text-[14px] font-medium">
                <CalendarDays className="size-4 text-olive" aria-hidden />
                {!startDay ? "Select pickup date" : !endDay ? "Select return date" : formatDuration(hours ?? 0)}
              </p>
              {(startDay || endDay) && (
                <button
                  type="button"
                  className="text-[13px] font-medium text-olive-ink underline-offset-4 hover:underline"
                  onClick={() => {
                    setStartDay(undefined);
                    setEndDay(undefined);
                  }}
                >
                  Clear dates
                </button>
              )}
            </div>
            <div className="p-4 sm:p-5">
              <RangeCalendar
                months={twoMonths ? 2 : 1}
                start={startDay}
                end={endDay}
                onChange={(s, e) => {
                  setStartDay(s);
                  setEndDay(e);
                  setError(null);
                  if (s && s === today && timeToMinutes(startTime) < nowIstMinutes() + 30) {
                    const next = TIME_SLOTS.find((t) => timeToMinutes(t) >= nowIstMinutes() + 30);
                    if (next) setStartTime(next);
                  }
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-asphalt/10 px-5 py-4">
              <label className="block">
                <span className={labelCls}>Pickup time</span>
                <select
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[6px] border border-asphalt/15 bg-ivory px-3 text-[14px]"
                >
                  {(startSlots.length ? startSlots : TIME_SLOTS).map((t) => (
                    <option key={t} value={t}>
                      {formatTime(t)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Return time</span>
                <select
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[6px] border border-asphalt/15 bg-ivory px-3 text-[14px]"
                >
                  {(endSlots.length ? endSlots : TIME_SLOTS).map((t) => (
                    <option key={t} value={t}>
                      {formatTime(t)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-asphalt/10 px-5 py-3">
              <p className="text-[12.5px] text-olive-ink">
                Times are Indian time (IST). Some vehicles need a minimum of 24 hours.
              </p>
              <button
                type="button"
                onClick={() => setDateOpen(false)}
                className="h-9 shrink-0 rounded-[6px] bg-alpine px-4 text-[13.5px] font-semibold text-ivory hover:bg-alpine-deep"
              >
                Done
              </button>
            </div>
          </PopoverContent>
        </Popover>

        {/* ------------------------------------------------ submit */}
        <div className={cn("flex items-center", compact ? "p-2" : "p-3")}>
          <button
            type="submit"
            disabled={pending}
            className={cn(
              "group inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-[7px] bg-expedition font-semibold text-asphalt transition-[background-color,transform] duration-200 hover:bg-[#f07a4a] active:scale-[0.98] disabled:opacity-70",
              compact ? "h-10 px-5 text-[14px]" : "h-[52px] px-7 text-[15.5px]"
            )}
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {compact ? "Update search" : "Find my ride"}
            {!pending && <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />}
          </button>
        </div>
      </div>

      {!compact && (
        <div className="flex flex-col gap-2 border-t border-asphalt/10 px-5 py-3 text-[13px] sm:flex-row sm:items-center sm:justify-between">
          <p className="text-olive-ink" aria-live="polite">
            {error ? (
              <span className="font-medium text-expedition-ink">{error}</span>
            ) : hours != null ? (
              <>
                <span className="font-medium text-asphalt">{formatDuration(hours)}</span> · availability checked
                live against partner calendars
              </>
            ) : startDay ? (
              "Now choose a return date."
            ) : (
              "Add dates to see real availability and total prices."
            )}
          </p>
          <button
            type="button"
            onClick={() => submit(undefined, "/radar")}
            className="inline-flex items-center gap-1.5 self-start font-medium text-alpine underline-offset-4 hover:underline sm:self-auto"
          >
            <MapPin className="size-3.5" aria-hidden /> Explore rentals on the map
          </button>
        </div>
      )}
      {compact && error && (
        <p className="border-t border-asphalt/10 px-4 py-2 text-[13px] font-medium text-expedition-ink" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

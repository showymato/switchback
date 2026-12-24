"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "motion/react";
import { ArrowRight, Crosshair, Expand, List, Loader2, LocateFixed, Map as MapIcon, Navigation, Search, X } from "lucide-react";
import { VehicleCard, vehicleHref, type VehicleCardData } from "@/components/vehicles/VehicleCard";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import { BookingModule, requestLocation, type AreaOption } from "@/components/search/BookingModule";
import type { MapPoint, RadarMapHandle } from "./RadarMap";
import { CATEGORIES, CATEGORY_LABEL, durationHours, formatDuration, searchHref, type Category, type SearchState } from "@/lib/search";
import { directionsUrl, formatKm, haversineKm } from "@/lib/geo";
import { formatPaise } from "@/lib/format";
import { useMediaQuery } from "@/lib/use-media";
import { getTown } from "@/lib/himachal";
import { cn } from "@/lib/utils";
import type { VehicleCategory } from "@/db/schema";

const RadarMap = dynamic(() => import("./RadarMap").then((m) => m.RadarMap), {
  ssr: false,
  loading: () => (
    <div className="relative h-full w-full bg-[#efece2]">
      <div aria-hidden className="contours absolute inset-0 text-alpine opacity-[0.08]" />
    </div>
  ),
});

export interface RadarVehicle extends VehicleCardData {
  location: { lat: number; lng: number } | null;
  pickupName: string | null;
  pickupLocationId: string | null;
  pickupAddress: string | null;
}

type Sheet = "peek" | "half" | "full";

function sheetOffset(sheet: Sheet, vh: number) {
  // translateY from the top of a sheet that is 88svh tall
  const h = vh * 0.88;
  if (sheet === "full") return 0;
  if (sheet === "half") return h - vh * 0.46;
  return h - 132;
}

export function RadarExperience({
  vehicles,
  areas,
  state,
}: {
  vehicles: RadarVehicle[];
  areas: AreaOption[];
  state: SearchState;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const desktop = useMediaQuery("(min-width: 1024px)", true);
  const [navPending, startNav] = useTransition();
  const mapApi = useRef<RadarMapHandle>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(state.near ?? null);
  const [locating, setLocating] = useState(false);
  const [locMessage, setLocMessage] = useState<string | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<string | null>(null);
  const [hoverVehicle, setHoverVehicle] = useState<string | null>(null);
  const [bounds, setBounds] = useState<{ west: number; south: number; east: number; north: number } | null>(null);
  const [mapMoved, setMapMoved] = useState(false);
  const [sheet, setSheet] = useState<Sheet>("half");
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const [vh, setVh] = useState(800);

  useEffect(() => {
    const update = () => setVh(window.innerHeight);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  // ----------------------------------------------------------- derived data
  const points: MapPoint[] = useMemo(() => {
    const byId = new Map<string, MapPoint>();
    for (const v of vehicles) {
      if (!v.location || !v.pickupLocationId) continue;
      const p = byId.get(v.pickupLocationId) ?? {
        id: v.pickupLocationId,
        lat: v.location.lat,
        lng: v.location.lng,
        name: v.pickupName ?? v.pickupArea ?? "Pickup point",
        vehicles: [],
      };
      p.vehicles.push({ id: v.vehicle.id, pricePaise: v.vehicle.dailyRatePaise });
      byId.set(v.pickupLocationId, p);
    }
    return [...byId.values()];
  }, [vehicles]);

  const withDistance = useMemo(
    () =>
      vehicles.map((v) => ({
        ...v,
        distanceKm: userLoc && v.location ? haversineKm(userLoc, v.location) : null,
      })),
    [vehicles, userLoc]
  );

  const listed = useMemo(() => {
    let list = withDistance;
    if (bounds) {
      list = list.filter(
        (v) =>
          v.location &&
          v.location.lng >= bounds.west &&
          v.location.lng <= bounds.east &&
          v.location.lat >= bounds.south &&
          v.location.lat <= bounds.north
      );
    }
    if (userLoc && (state.sort === "distance" || !state.sort)) {
      list = [...list].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }
    return list;
  }, [withDistance, bounds, userLoc, state.sort]);

  const offMap = vehicles.filter((v) => !v.location).length;
  const selectedVehicles = selectedPoint ? withDistance.filter((v) => v.pickupLocationId === selectedPoint) : [];
  const hours = durationHours(state.startsAt, state.endsAt);

  // ----------------------------------------------------------- actions
  const navigate = useCallback(
    (patch: Partial<SearchState>) => {
      startNav(() => router.replace(searchHref("/radar", { ...state, ...patch }), { scroll: false }));
      setSelectedPoint(null);
      setBounds(null);
    },
    [router, state]
  );

  async function nearMe() {
    setLocating(true);
    setLocMessage(null);
    try {
      const pos = await requestLocation();
      setUserLoc(pos);
      mapApi.current?.flyTo(pos.lat, pos.lng, 13.5);
    } catch (err) {
      setUserLoc(null);
      setLocMessage((err as Error).message);
      mapApi.current?.fitAll();
    } finally {
      setLocating(false);
    }
  }

  function selectPoint(id: string | null) {
    setSelectedPoint(id);
    if (!id) return;
    if (!desktop) {
      setSheet("peek");
      return;
    }
    const first = vehicles.find((v) => v.pickupLocationId === id);
    if (first) {
      listRef.current
        ?.querySelector(`[data-vehicle="${first.vehicle.id}"]`)
        ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
    }
  }

  function showOnMap(v: RadarVehicle) {
    if (!v.location || !v.pickupLocationId) return;
    mapApi.current?.flyTo(v.location.lat, v.location.lng, 15);
    setSelectedPoint(v.pickupLocationId);
    if (!desktop) {
      setMobileView("map");
      setSheet("peek");
    }
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    const order: Sheet[] = ["full", "half", "peek"];
    const idx = order.indexOf(sheet);
    if (info.velocity.y > 400 || info.offset.y > 80) setSheet(order[Math.min(idx + 1, 2)]);
    else if (info.velocity.y < -400 || info.offset.y < -80) setSheet(order[Math.max(idx - 1, 0)]);
  }

  // ----------------------------------------------------------- pieces
  const categoryChips = (
    <div className="scrollbar-none flex gap-1.5 overflow-x-auto">
      {[undefined, ...CATEGORIES].map((c) => {
        const active = state.category === c;
        return (
          <button
            key={c ?? "all"}
            type="button"
            aria-pressed={active}
            onClick={() => navigate({ category: c as Category | undefined, fourByFour: c === "suv" ? state.fourByFour : undefined })}
            className={cn(
              "h-9 shrink-0 rounded-full border px-3.5 text-[13.5px] font-medium shadow-sm transition-colors",
              active ? "border-asphalt bg-asphalt text-ivory" : "border-asphalt/12 bg-card text-asphalt hover:border-asphalt/35"
            )}
          >
            {c ? CATEGORY_LABEL[c].many : "All"}
          </button>
        );
      })}
    </div>
  );

  const nearButton = (
    <button
      type="button"
      onClick={nearMe}
      disabled={locating}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] font-semibold shadow-sm transition-colors",
        userLoc ? "border-expedition bg-expedition text-asphalt" : "border-asphalt/12 bg-card text-asphalt hover:border-asphalt/35"
      )}
    >
      {locating ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4" />}
      Near me
    </button>
  );

  const listHeader = (
    <div className="flex items-center justify-between gap-3">
      <p className="text-[14px] text-olive-ink" aria-live="polite">
        <span className="font-semibold text-asphalt tabular">{listed.length}</span> {listed.length === 1 ? "rental" : "rentals"}
        {bounds ? " in this map area" : hours != null ? " free for your dates" : ""}
        {userLoc && " · nearest first"}
      </p>
      {bounds && (
        <button type="button" onClick={() => setBounds(null)} className="inline-flex items-center gap-1 text-[13px] font-medium text-olive-ink hover:text-asphalt">
          <X className="size-3.5" /> Clear map area
        </button>
      )}
    </div>
  );

  const list = (
    <div ref={listRef}>
      {listed.length === 0 ? (
        <div className="rounded-[10px] border border-asphalt/10 bg-card p-8 text-center">
          <p className="font-heading text-[18px]">{areas.length === 0 ? "No rentals listed yet." : `No rentals ${bounds ? "in this part of the map" : "match"}.`}</p>
          <p className="mt-2 text-[14px] text-olive-ink">
            {areas.length === 0 ? "We’re signing up rental partners across Himachal." : bounds ? "Zoom out or clear the map area." : "Try other dates, another category, or all pickup areas."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {bounds && (
              <button type="button" onClick={() => setBounds(null)} className="h-9 rounded-[6px] bg-alpine px-4 text-[13.5px] font-semibold text-ivory">
                Clear map area
              </button>
            )}
            {!bounds && state.category && (
              <button type="button" onClick={() => navigate({ category: undefined })} className="h-9 rounded-[6px] border border-asphalt/15 px-4 text-[13.5px] font-medium">
                All categories
              </button>
            )}
            {!bounds && state.startsAt && (
              <button type="button" onClick={() => navigate({ startsAt: undefined, endsAt: undefined })} className="h-9 rounded-[6px] border border-asphalt/15 px-4 text-[13.5px] font-medium">
                Any dates
              </button>
            )}
          </div>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-x-5 gap-y-9 sm:grid-cols-2">
          {listed.map((v) => (
            <li key={v.vehicle.id} data-vehicle={v.vehicle.id} className="relative">
              <VehicleCard
                data={v}
                search={state}
                active={hoverVehicle === v.vehicle.id || (selectedPoint != null && selectedPoint === v.pickupLocationId)}
                onPointerEnter={() => setHoverVehicle(v.vehicle.id)}
                onPointerLeave={() => setHoverVehicle(null)}
                onFocus={() => setHoverVehicle(v.vehicle.id)}
              />
              {v.location && (
                <button
                  type="button"
                  onClick={() => showOnMap(v)}
                  className="relative z-20 mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-alpine underline-offset-4 hover:underline"
                >
                  <MapIcon className="size-3.5" aria-hidden /> Show on map
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {offMap > 0 && !bounds && (
        <p className="mt-8 border-t border-asphalt/10 pt-4 text-[12.5px] text-olive-ink">
          {offMap} {offMap === 1 ? "rental is" : "rentals are"} listed without a map pin yet — {offMap === 1 ? "it’s" : "they’re"} in the
          list above but not on the map.
        </p>
      )}
    </div>
  );

  const preview = selectedVehicles.length > 0 && (
    <motion.div
      key={selectedPoint}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-[400px] overflow-hidden rounded-[12px] bg-card shadow-[0_24px_60px_-20px_rgba(10,20,12,0.5)] ring-1 ring-asphalt/10"
      role="dialog"
      aria-label={`Rentals at ${selectedVehicles[0].pickupName ?? "this pickup point"}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-asphalt/10 px-4 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold">{selectedVehicles[0].pickupName ?? selectedVehicles[0].pickupArea}</p>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-olive-ink">
            {selectedVehicles[0].partnerName}
            {selectedVehicles[0].distanceKm != null && ` · ~${formatKm(selectedVehicles[0].distanceKm)} straight line`}
          </p>
          {selectedVehicles[0].pickupAddress && <p className="mt-0.5 text-[12.5px] text-asphalt/80">{selectedVehicles[0].pickupAddress}</p>}
        </div>
        <button type="button" onClick={() => setSelectedPoint(null)} aria-label="Close preview" className="inline-flex size-8 shrink-0 items-center justify-center rounded-full hover:bg-ivory-deep">
          <X className="size-4" />
        </button>
      </div>
      <ul className="max-h-[42svh] divide-y divide-asphalt/10 overflow-y-auto">
        {selectedVehicles.map((v) => (
          <li key={v.vehicle.id} className="flex gap-3 p-3">
            <div className="h-[68px] w-[92px] shrink-0 overflow-hidden rounded-[6px]">
              <VehicleImage fileKey={v.images[0]?.thumbKey ?? v.images[0]?.fileKey} category={v.vehicle.category as VehicleCategory} caption={false} className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-heading text-[15px]">
                {v.vehicle.make} {v.vehicle.model}
              </p>
              <p className="text-[13px] text-asphalt">
                <span className="font-semibold tabular">{formatPaise(v.vehicle.dailyRatePaise)}</span>
                <span className="text-olive-ink"> / day</span>
                {v.quote && <span className="text-olive-ink"> · {formatPaise(v.quote.subtotalPaise)} total</span>}
              </p>
              <p className="text-[12px] text-olive-ink">
                {v.availabilityChecked ? (v.quoteError ? v.quoteError : "Available for your dates") : "Add dates to check availability"}
              </p>
              <Link href={vehicleHref(v.vehicle.slug, state)} className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-alpine hover:underline">
                View vehicle <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {selectedVehicles[0].location && (
        <a
          href={directionsUrl(selectedVehicles[0].location.lat, selectedVehicles[0].location.lng)}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-1.5 border-t border-asphalt/10 py-2.5 text-[13px] font-medium text-asphalt hover:bg-ivory-deep"
        >
          <Navigation className="size-3.5" aria-hidden /> Directions to pickup
          <span className="sr-only">(opens your maps app)</span>
        </a>
      )}
    </motion.div>
  );

  const mapEl = (
    <RadarMap
      ref={mapApi}
      points={points} emptyCenter={getTown(state.town)}
      selectedPointId={selectedPoint}
      highlightVehicleId={hoverVehicle}
      userLocation={userLoc}
      onSelectPoint={selectPoint}
      onMoveEnd={(userInitiated) => userInitiated && setMapMoved(true)}
    />
  );

  const mapOverlays = (
    <>
      <AnimatePresence>
        {mapMoved && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            onClick={() => {
              setBounds(mapApi.current?.getBounds() ?? null);
              setMapMoved(false);
              setSelectedPoint(null);
            }}
            className="absolute left-1/2 top-4 z-10 inline-flex h-10 -translate-x-1/2 items-center gap-2 rounded-full bg-asphalt px-4 text-[13.5px] font-semibold text-ivory shadow-lg"
          >
            <Search className="size-4" /> Search this area
          </motion.button>
        )}
      </AnimatePresence>
      <div className="absolute bottom-6 right-3 z-10 flex flex-col gap-2 lg:bottom-auto lg:top-[92px]">
        <button
          type="button"
          onClick={() => (userLoc ? mapApi.current?.flyTo(userLoc.lat, userLoc.lng, 14) : mapApi.current?.fitAll())}
          aria-label={userLoc ? "Re-centre on my location" : "Re-centre on all rentals"}
          className="inline-flex size-[29px] items-center justify-center rounded-[4px] bg-white text-asphalt shadow-[0_0_0_2px_rgba(0,0,0,0.1)] hover:bg-ivory"
        >
          <LocateFixed className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => mapApi.current?.fitAll()}
          aria-label="Show all rentals"
          className="inline-flex size-[29px] items-center justify-center rounded-[4px] bg-white text-asphalt shadow-[0_0_0_2px_rgba(0,0,0,0.1)] hover:bg-ivory"
        >
          <Expand className="size-4" />
        </button>
      </div>
      {locMessage && (
        <p role="status" className="absolute left-3 right-3 top-16 z-10 mx-auto max-w-sm rounded-[8px] bg-card px-4 py-2.5 text-center text-[13px] text-asphalt shadow-lg lg:top-4">
          {locMessage}
        </p>
      )}
    </>
  );

  // ================================================================= desktop
  if (desktop) {
    return (
      <div className={cn("grid h-[calc(100svh-var(--header-h))] grid-cols-1 lg:grid-cols-[minmax(460px,46%)_1fr]", navPending && "cursor-progress")}>
        <div className="flex min-h-0 min-w-0 flex-col border-r border-asphalt/10">
          <div className="space-y-4 border-b border-asphalt/10 px-6 pb-5 pt-6 xl:px-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-expedition-ink">GOibex Radar</p>
                <h1 className="mt-1 font-display text-[clamp(1.8rem,2.6vw,2.4rem)]">Find your next ride around you.</h1>
              </div>
              <Link href={searchHref("/vehicles", state)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] border border-asphalt/15 px-3 text-[13.5px] font-medium hover:bg-ivory-deep">
                <List className="size-4" /> List view
              </Link>
            </div>
            <BookingModule variant="compact" areas={areas} initial={state} action="/radar" showCategories={false} />
            <div className="flex items-center gap-2">
              {nearButton}
              <span className="h-6 w-px bg-asphalt/10" aria-hidden />
              {categoryChips}
            </div>
          </div>
          <div className={cn("min-h-0 flex-1 overflow-y-auto px-6 pb-10 pt-5 xl:px-8", navPending && "opacity-60 transition-opacity")}>
            {listHeader}
            <div className="mt-5">{list}</div>
          </div>
        </div>
        <div className="relative min-h-0 max-lg:hidden">
          {mapEl}
          {mapOverlays}
          <div className="pointer-events-none absolute bottom-8 left-5 z-10 flex">
            <div className="pointer-events-auto">
              <AnimatePresence mode="wait">{preview}</AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ================================================================= mobile
  const sheetH = vh * 0.88;
  return (
    <div className="relative h-[calc(100svh-var(--header-h))] overflow-hidden">
      <h1 className="sr-only">GOibex Radar: rentals on the map</h1>
      <div className="absolute inset-0" aria-hidden={mobileView === "list"}>
        {mapEl}
        {mapOverlays}
      </div>

      <div className="absolute inset-x-0 top-0 z-20 space-y-2 bg-gradient-to-b from-ivory/90 via-ivory/60 to-transparent px-3 pb-6 pt-3">
        <div className="flex gap-1.5">
          {nearButton}
          <span className="h-9 w-px shrink-0 bg-asphalt/10" aria-hidden />
          <div className="min-w-0 flex-1">{categoryChips}</div>
        </div>
      </div>

      {/* selected point preview above the peeking sheet */}
      <div className="pointer-events-none absolute inset-x-3 z-30 flex justify-center" style={{ bottom: 144 }}>
        <div className="pointer-events-auto w-full max-w-[400px]">
          <AnimatePresence mode="wait">{sheet === "peek" && preview}</AnimatePresence>
        </div>
      </div>

      {/* draggable bottom sheet */}
      <motion.section
        aria-label="Rentals list"
        className="absolute inset-x-0 bottom-0 z-40 flex flex-col rounded-t-[16px] bg-ivory shadow-[0_-12px_40px_-12px_rgba(10,20,12,0.35)]"
        style={{ height: sheetH }}
        initial={false}
        animate={{ y: mobileView === "list" ? 0 : sheetOffset(sheet, vh) }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 40 }}
        drag={mobileView === "list" ? false : "y"}
        dragConstraints={{ top: 0, bottom: sheetH - 132 }}
        dragElastic={0.08}
        dragMomentum={false}
        onDragEnd={onDragEnd}
      >
        <div className="shrink-0 cursor-grab px-4 pb-3 pt-2.5 active:cursor-grabbing">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-asphalt/20" aria-hidden />
          <div className="mt-3 flex items-center justify-between gap-2">
            {listHeader}
          </div>
          <div className="mt-2.5 flex gap-2">
            {(["peek", "half", "full"] as Sheet[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setMobileView("map");
                  setSheet(s);
                }}
                className={cn("sr-only focus:not-sr-only focus:rounded focus:border focus:px-2 focus:text-[12px]")}
              >
                {s === "peek" ? "Collapse list" : s === "half" ? "Show half list" : "Expand list"}
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-28">
          {(sheet !== "peek" || mobileView === "list") && (
            <div className="mb-6">
              <BookingModule variant="compact" areas={areas} initial={state} action="/radar" showCategories={false} />
            </div>
          )}
          {list}
        </div>
      </motion.section>

      <button
        type="button"
        onClick={() => {
          if (mobileView === "list" || sheet === "full") {
            setMobileView("map");
            setSheet("peek");
          } else {
            setMobileView("list");
          }
        }}
        className="absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 z-50 inline-flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-asphalt px-5 text-[14px] font-semibold text-ivory shadow-xl"
      >
        {mobileView === "map" && sheet !== "full" ? (
          <>
            <List className="size-4" /> List
          </>
        ) : (
          <>
            <MapIcon className="size-4" /> Map
          </>
        )}
      </button>
      {hours != null && (
        <span className="sr-only">
          Showing availability for {formatDuration(hours)}.
        </span>
      )}
    </div>
  );
}

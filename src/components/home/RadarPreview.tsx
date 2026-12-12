"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Crosshair, Loader2 } from "lucide-react";
import type { MapPoint, RadarMapHandle } from "@/components/radar/RadarMap";
import { requestLocation } from "@/components/search/BookingModule";
import { formatPaise } from "@/lib/format";
import { formatKm, haversineKm } from "@/lib/geo";

const RadarMap = dynamic(() => import("@/components/radar/RadarMap").then((m) => m.RadarMap), { ssr: false });

export interface PreviewVehicle {
  id: string;
  slug: string;
  name: string;
  partnerName: string;
  pricePaise: number;
  pickupLocationId: string;
  pickupName: string;
  lat: number;
  lng: number;
}

/**
 * A working miniature of GOibex Radar on the homepage. The map (and the MapLibre
 * bundle) loads only when this section scrolls near the viewport; gestures are
 * cooperative so it never traps page scrolling.
 */
export function RadarPreview({ vehicles }: { vehicles: PreviewVehicle[] }) {
  const holder = useRef<HTMLDivElement>(null);
  const api = useRef<RadarMapHandle>(null);
  const [visible, setVisible] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const points: MapPoint[] = useMemo(() => {
    const byId = new Map<string, MapPoint>();
    for (const v of vehicles) {
      const p = byId.get(v.pickupLocationId) ?? { id: v.pickupLocationId, lat: v.lat, lng: v.lng, name: v.pickupName, vehicles: [] };
      p.vehicles.push({ id: v.id, pricePaise: v.pricePaise });
      byId.set(v.pickupLocationId, p);
    }
    return [...byId.values()];
  }, [vehicles]);

  const atSelected = vehicles.filter((v) => v.pickupLocationId === selected);

  async function nearMe() {
    setLocating(true);
    setMessage(null);
    try {
      const pos = await requestLocation();
      setUserLoc(pos);
      api.current?.flyTo(pos.lat, pos.lng, 13);
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setLocating(false);
    }
  }

  const radarHref = userLoc ? `/radar?near=${userLoc.lat.toFixed(3)},${userLoc.lng.toFixed(3)}&sort=distance` : "/radar";

  return (
    <div ref={holder} className="relative h-[460px] overflow-hidden rounded-[12px] bg-[#efece2] ring-1 ring-asphalt/10 sm:h-[540px]">
      {visible ? (
        <RadarMap
          ref={api}
          points={points}
          interactive="preview"
          selectedPointId={selected}
          userLocation={userLoc}
          onSelectPoint={setSelected}
        />
      ) : (
        <div aria-hidden className="contours absolute inset-0 text-alpine opacity-[0.08]" />
      )}

      <div className="absolute left-3 top-3 z-10 flex gap-2">
        <button
          type="button"
          onClick={nearMe}
          disabled={locating}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-card px-3.5 text-[13.5px] font-semibold text-asphalt shadow-md ring-1 ring-asphalt/10"
        >
          {locating ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4 text-expedition-ink" />}
          Near me
        </button>
      </div>
      {message && (
        <p role="status" className="absolute left-3 right-3 top-14 z-10 max-w-sm rounded-[8px] bg-card px-3 py-2 text-[12.5px] shadow-md">
          {message}
        </p>
      )}

      <div className="absolute inset-x-3 bottom-10 z-10 flex flex-col items-start gap-2 sm:left-4 sm:right-auto sm:w-[340px]">
        <AnimatePresence mode="wait">
          {atSelected.length > 0 && (
            <motion.div
              key={selected}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.25 }}
              className="w-full rounded-[10px] bg-card p-3 shadow-xl ring-1 ring-asphalt/10"
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-olive-ink">
                {atSelected[0].pickupName}
                {userLoc && ` · ~${formatKm(haversineKm(userLoc, atSelected[0]))}`}
              </p>
              <ul className="mt-2 space-y-1.5">
                {atSelected.map((v) => (
                  <li key={v.id}>
                    <Link href={`/vehicles/${v.slug}`} className="group flex items-baseline justify-between gap-3 text-[14px]">
                      <span className="truncate font-medium group-hover:underline">{v.name}</span>
                      <span className="shrink-0 font-mono text-[12.5px] tabular">{formatPaise(v.pricePaise)}/day</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
        <Link
          href={radarHref}
          className="inline-flex h-11 items-center gap-2 rounded-[7px] bg-asphalt px-5 text-[14px] font-semibold text-ivory shadow-lg transition-colors hover:bg-alpine"
        >
          Open GOibex Radar <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}

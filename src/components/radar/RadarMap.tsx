"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import maplibregl, { type Map as MlMap, type StyleSpecification } from "maplibre-gl";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HIMACHAL } from "@/lib/geo";
import { cn } from "@/lib/utils";

/** A pickup point on the map, carrying the vehicles that can be collected there. */
export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  name: string;
  vehicles: { id: string; pricePaise: number }[];
}

export interface RadarMapHandle {
  flyTo: (lat: number, lng: number, zoom?: number) => void;
  fitAll: () => void;
  getBounds: () => { west: number; south: number; east: number; north: number } | null;
}

type Cluster = { key: string; lat: number; lng: number; pointIds: string[] };

const LOAD_TIMEOUT_MS = 12_000;
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
// Public-domain elevation (Mapzen Terrain Tiles on AWS Open Data), used only for relief shading.
const DEM_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";

const PALETTE = {
  land: "#efece2",
  water: "#b9cbc4",
  wood: "#dfe3d1",
  park: "#dde3cf",
  residential: "#e9e5d9",
  building: "#e2ddcf",
  roadMinor: "#ffffff",
  roadMajor: "#fbf8f0",
  roadCasing: "#cbc6b6",
  label: "#4b5242",
  labelHalo: "#f5f3eb",
};

/** Re-skin OpenFreeMap's Positron into the GOibex terrain palette. */
function restyle(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.map((layer) => {
    const l = structuredClone(layer) as typeof layer & { paint?: Record<string, unknown>; layout?: Record<string, unknown> };
    const id = l.id;
    const paint = (l.paint ??= {});
    if (id === "background") paint["background-color"] = PALETTE.land;
    else if (id === "water") paint["fill-color"] = PALETTE.water;
    else if (id === "waterway") {
      paint["line-color"] = PALETTE.water;
    } else if (id === "park") paint["fill-color"] = PALETTE.park;
    else if (id.startsWith("landcover_wood")) {
      paint["fill-color"] = PALETTE.wood;
      paint["fill-opacity"] = 0.8;
    } else if (id.startsWith("landcover_glacier") || id.startsWith("landcover_ice")) paint["fill-color"] = "#f7f7f2";
    else if (id === "landuse_residential") paint["fill-color"] = PALETTE.residential;
    else if (id === "building") paint["fill-color"] = PALETTE.building;
    else if (l.type === "line" && /casing/.test(id) && id.startsWith("highway")) paint["line-color"] = PALETTE.roadCasing;
    else if (l.type === "line" && /highway_(major|motorway)_(inner|subtle)/.test(id)) paint["line-color"] = PALETTE.roadMajor;
    else if (l.type === "line" && /highway_(minor|path)/.test(id)) paint["line-color"] = PALETTE.roadMinor;
    else if (l.type === "symbol") {
      paint["text-color"] = PALETTE.label;
      paint["text-halo-color"] = PALETTE.labelHalo;
      paint["text-halo-width"] = 1.4;
      // Minimal labels: drop shields and country-scale noise.
      if (/shield|country|state|airport/.test(id)) (l.layout ??= {}).visibility = "none";
    }
    if (/^boundary/.test(id)) (l.layout ??= {}).visibility = "none";
    return l;
  });

  const firstRoad = layers.findIndex((l) => l.id.startsWith("tunnel_") || l.id.startsWith("highway"));
  const hillshade = {
    id: "goibex-hillshade",
    type: "hillshade",
    source: "goibex-dem",
    paint: {
      "hillshade-exaggeration": 0.45,
      "hillshade-shadow-color": "#3e4a39",
      "hillshade-highlight-color": "#fffdf4",
      "hillshade-accent-color": "#6f7861",
      "hillshade-illumination-direction": 315,
    },
  } as StyleSpecification["layers"][number];
  layers.splice(firstRoad === -1 ? layers.length : firstRoad, 0, hillshade);

  return {
    ...style,
    sources: {
      ...style.sources,
      "goibex-dem": {
        type: "raster-dem",
        tiles: [DEM_TILES],
        encoding: "terrarium",
        tileSize: 256,
        maxzoom: 14,
        attribution: "Terrain: Mapzen / AWS Terrain Tiles",
      },
    },
    layers,
  };
}

function clusterPoints(map: MlMap, points: MapPoint[], radiusPx: number): Cluster[] {
  const projected = points.map((p) => ({ p, xy: map.project([p.lng, p.lat]) }));
  const used = new Set<string>();
  const clusters: Cluster[] = [];
  for (const a of projected) {
    if (used.has(a.p.id)) continue;
    used.add(a.p.id);
    const members = [a];
    for (const b of projected) {
      if (used.has(b.p.id)) continue;
      if (Math.hypot(a.xy.x - b.xy.x, a.xy.y - b.xy.y) < radiusPx) {
        used.add(b.p.id);
        members.push(b);
      }
    }
    clusters.push({
      key: members.map((m) => m.p.id).sort().join("|"),
      lat: members.reduce((s, m) => s + m.p.lat, 0) / members.length,
      lng: members.reduce((s, m) => s + m.p.lng, 0) / members.length,
      pointIds: members.map((m) => m.p.id),
    });
  }
  return clusters;
}

function formatShortPrice(paise: number) {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

export const RadarMap = forwardRef<
  RadarMapHandle,
  {
    points: MapPoint[];
    /** Where to look when there are no points, e.g. a chosen town with no vehicles yet. */
    emptyCenter?: { lat: number; lng: number };
    selectedPointId?: string | null;
    highlightVehicleId?: string | null;
    userLocation?: { lat: number; lng: number } | null;
    onSelectPoint?: (id: string | null) => void;
    onMoveEnd?: (userInitiated: boolean) => void;
    interactive?: "full" | "preview";
    className?: string;
    onReady?: () => void;
    /** Shown if the map can't load. Say where the same information is. */
    failedText?: string;
  }
>(function RadarMap(
  { points, emptyCenter, selectedPointId, highlightVehicleId, userLocation, onSelectPoint, onMoveEnd, interactive = "full", className, onReady, failedText = "The map couldn’t load. Every rental is still in the list." },
  ref
) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLDivElement }>());
  const userMarker = useRef<{ marker: maplibregl.Marker; el: HTMLDivElement } | null>(null);
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const centerRef = useRef(emptyCenter);
  centerRef.current = emptyCenter;
  const callbacks = useRef({ onSelectPoint, onMoveEnd, onReady });
  callbacks.current = { onSelectPoint, onMoveEnd, onReady };

  function fitAll(animate = true) {
    const map = mapRef.current;
    if (!map) return;
    const pts = pointsRef.current;
    if (pts.length === 0) {
      const c = centerRef.current;
      map.easeTo({ center: c ? [c.lng, c.lat] : [HIMACHAL.lng, HIMACHAL.lat], zoom: c ? 12 : 7, duration: animate ? 800 : 0 });
      return;
    }
    if (pts.length === 1) {
      map.easeTo({ center: [pts[0].lng, pts[0].lat], zoom: 14, duration: animate ? 800 : 0 });
      return;
    }
    const b = new maplibregl.LngLatBounds();
    pts.forEach((p) => b.extend([p.lng, p.lat]));
    map.fitBounds(b, { padding: 80, maxZoom: 14.5, duration: animate ? 800 : 0 });
  }

  useImperativeHandle(ref, () => ({
    flyTo: (lat, lng, zoom = 14.5) => mapRef.current?.flyTo({ center: [lng, lat], zoom, speed: 1.4, essential: true }),
    fitAll: () => fitAll(true),
    getBounds: () => {
      const b = mapRef.current?.getBounds();
      return b ? { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() } : null;
    },
  }));

  // ------------------------------------------------------------------ init
  useEffect(() => {
    if (!container.current) return;
    let cancelled = false;
    let map: MlMap | null = null;
    let started = false;
    const request = new AbortController();
    const fail = (reason: unknown) => {
      if (cancelled || started) return;
      console.error("[radar] map failed to load", reason);
      window.clearTimeout(watchdog);
      cancelled = true;
      request.abort();
      map?.remove();
      map = null;
      mapRef.current = null;
      setFailed(true);
    };
    // Whatever goes wrong (blocked host, stalled download, no WebGL), the visitor gets an answer.
    const watchdog = window.setTimeout(() => fail("timed out"), LOAD_TIMEOUT_MS);

    (async () => {
      let style: StyleSpecification;
      try {
        const res = await fetch(STYLE_URL, { signal: request.signal });
        if (!res.ok) throw new Error(`style ${res.status}`);
        style = restyle(await res.json());
      } catch (err) {
        fail(err);
        return;
      }
      if (cancelled || !container.current) return;

      try {
        map = new maplibregl.Map({
          container: container.current,
          style,
          center: [HIMACHAL.lng, HIMACHAL.lat],
          zoom: 7,
          minZoom: 6,
          maxZoom: 17.5,
          attributionControl: { compact: true },
          cooperativeGestures: interactive === "preview",
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
      } catch (err) {
        fail(err); // e.g. WebGL is off or unavailable
        return;
      }
      map.touchZoomRotate.disableRotation();
      if (interactive === "full") map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      mapRef.current = map;

      const recluster = () => setClusters(clusterPoints(map!, pointsRef.current, 46));
      // Not "load": that waits for every tile, so one stalled tile kept the loader up for good.
      // Markers and controls only need the style.
      map.once("style.load", () => {
        if (cancelled) return;
        started = true;
        window.clearTimeout(watchdog);
        fitAll(false);
        recluster();
        setReady(true);
        callbacks.current.onReady?.();
      });
      // A move is the visitor's own if it *started* from a gesture; inertia and
      // programmatic flyTo/fitBounds end without an originalEvent, so check at start.
      let userMove = false;
      map.on("movestart", (e) => {
        userMove = Boolean((e as { originalEvent?: unknown }).originalEvent);
      });
      map.on("moveend", () => {
        recluster();
        callbacks.current.onMoveEnd?.(userMove);
        userMove = false;
      });
      map.on("click", (e) => {
        // Clicks on empty map (not a marker) clear the selection.
        if ((e.originalEvent.target as HTMLElement).closest("[data-marker]")) return;
        callbacks.current.onSelectPoint?.(null);
      });
      map.on("error", (e) => console.warn("[radar] map error", e.error?.message));
    })();

    const markerStore = markers.current;
    return () => {
      cancelled = true;
      window.clearTimeout(watchdog);
      request.abort();
      markerStore.forEach(({ marker }) => marker.remove());
      markerStore.clear();
      userMarker.current?.marker.remove();
      userMarker.current = null;
      map?.remove();
      mapRef.current = null;
    };
  }, [interactive, attempt]);

  // Re-cluster and re-fit when the set of points changes (new search).
  const pointsKey = points.map((p) => p.id).join(",");
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    setClusters(clusterPoints(map, points, 46));
    fitAll(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointsKey, ready, emptyCenter?.lat, emptyCenter?.lng]);

  // ------------------------------------------------------------------ marker sync
  const [, setPortalTick] = useState(0);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const store = markers.current;
    const keep = new Set(clusters.map((c) => c.key));
    store.forEach((m, key) => {
      if (!keep.has(key)) {
        m.marker.remove();
        store.delete(key);
      }
    });
    for (const c of clusters) {
      if (store.has(c.key)) continue;
      const el = document.createElement("div");
      el.dataset.marker = c.key;
      const marker = new maplibregl.Marker({ element: el, anchor: "bottom" }).setLngLat([c.lng, c.lat]).addTo(map);
      store.set(c.key, { marker, el });
    }
    // force portals to re-render into fresh elements
    setPortalTick((t) => t + 1);
  }, [clusters]);

  // ------------------------------------------------------------------ user location
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (!userLocation) {
      userMarker.current?.marker.remove();
      userMarker.current = null;
      return;
    }
    if (!userMarker.current) {
      const el = document.createElement("div");
      el.setAttribute("aria-label", "Your location");
      el.innerHTML =
        '<span class="goibex-pulse relative block size-4 rounded-full text-[#e96a38]"><span class="absolute inset-0 rounded-full border-[3px] border-white bg-[#e96a38] shadow-md"></span></span>';
      userMarker.current = { el, marker: new maplibregl.Marker({ element: el }).setLngLat([userLocation.lng, userLocation.lat]).addTo(map) };
    } else {
      userMarker.current.marker.setLngLat([userLocation.lng, userLocation.lat]);
    }
  }, [userLocation, ready]);

  const pointById = new Map(points.map((p) => [p.id, p]));

  return (
    <div className={cn("relative h-full w-full overflow-hidden bg-[#efece2] max-lg:[&_.maplibregl-ctrl-top-right]:hidden", className)}>
      {/* maplibre forces position:relative on its container, so size it explicitly */}
      <div ref={container} className="h-full w-full" />
      {!ready && !failed && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div aria-hidden className="contours absolute inset-0 text-alpine opacity-[0.08]" />
          <span className="relative font-mono text-[11px] uppercase tracking-[0.16em] text-olive-ink">Loading terrain…</span>
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <div aria-hidden className="contours absolute inset-0 text-alpine opacity-[0.08]" />
          <div role="alert" className="relative max-w-xs text-[14px] text-olive-ink">
            <p>{failedText}</p>
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setReady(false);
                setAttempt((n) => n + 1);
              }}
              className="mt-4 h-11 rounded-[6px] bg-alpine px-5 text-[14px] font-semibold text-ivory"
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {clusters.map((c) => {
        const holder = markers.current.get(c.key);
        if (!holder) return null;
        const members = c.pointIds.map((id) => pointById.get(id)).filter(Boolean) as MapPoint[];
        const vehicles = members.flatMap((m) => m.vehicles);
        if (vehicles.length === 0) return null;

        if (members.length > 1) {
          return createPortal(
            <button
              type="button"
              aria-label={`${vehicles.length} rentals at ${members.length} pickup points — zoom in`}
              onClick={() => {
                const map = mapRef.current;
                if (!map) return;
                const b = new maplibregl.LngLatBounds();
                members.forEach((m) => b.extend([m.lng, m.lat]));
                map.fitBounds(b, { padding: 120, maxZoom: 16, duration: 700 });
              }}
              className="flex size-11 items-center justify-center rounded-full border-2 border-ivory bg-alpine font-mono text-[13px] font-semibold text-ivory shadow-[0_6px_18px_-6px_rgba(25,28,25,0.6)] transition-transform hover:scale-110"
            >
              {vehicles.length}
            </button>,
            holder.el,
            c.key
          );
        }

        const point = members[0];
        const selected = selectedPointId === point.id;
        const highlighted = highlightVehicleId ? point.vehicles.find((v) => v.id === highlightVehicleId) : undefined;
        const min = Math.min(...point.vehicles.map((v) => v.pricePaise));
        const label = formatShortPrice(highlighted ? highlighted.pricePaise : min);
        const active = selected || Boolean(highlighted);
        return createPortal(
          <button
            type="button"
            aria-label={`${point.name}: ${point.vehicles.length} ${point.vehicles.length === 1 ? "rental" : "rentals"} from ${formatShortPrice(min)} a day`}
            aria-pressed={selected}
            onClick={() => callbacks.current.onSelectPoint?.(selected ? null : point.id)}
            className={cn(
              "group relative mb-1.5 flex items-center gap-1 rounded-full border px-3 py-1.5 font-mono text-[13px] font-semibold tabular shadow-[0_6px_16px_-8px_rgba(25,28,25,0.55)] transition-[transform,background-color,color,border-color] duration-200 ease-[var(--ease-out)]",
              active
                ? "z-10 scale-110 border-expedition bg-expedition text-asphalt"
                : "border-asphalt/10 bg-card text-asphalt hover:scale-105 hover:border-asphalt/30"
            )}
          >
            {!highlighted && point.vehicles.length > 1 && <span className="font-sans text-[10px] font-medium opacity-70">from</span>}
            {label}
            {!highlighted && point.vehicles.length > 1 && (
              <span className={cn("ml-0.5 rounded-full px-1.5 text-[10px]", active ? "bg-asphalt/15" : "bg-ivory-deep")}>
                {point.vehicles.length}
              </span>
            )}
            <span
              aria-hidden
              className={cn(
                "absolute -bottom-[5px] left-1/2 size-2.5 -translate-x-1/2 rotate-45 border-b border-r",
                active ? "border-expedition bg-expedition" : "border-asphalt/10 bg-card"
              )}
            />
          </button>,
          holder.el,
          c.key
        );
      })}
    </div>
  );
});

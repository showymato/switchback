"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { MapPoint } from "@/components/radar/RadarMap";

const RadarMap = dynamic(() => import("@/components/radar/RadarMap").then((m) => m.RadarMap), { ssr: false });

/** One pickup counter on the terrain map, loaded only when scrolled near. */
export function PickupMap({ point }: { point: MapPoint }) {
  const holder = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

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
      { rootMargin: "300px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={holder} className="relative aspect-[16/9] overflow-hidden rounded-[8px] bg-ivory-deep ring-1 ring-asphalt/[0.06]">
      <div aria-hidden className="contours absolute inset-0 text-olive/25" />
      {visible && <RadarMap points={[point]} interactive="preview" selectedPointId={point.id} failedText="The map couldn’t load. The address and directions are next to it." />}
    </div>
  );
}

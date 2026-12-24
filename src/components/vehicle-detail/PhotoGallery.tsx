"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, ZoomIn, ZoomOut } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VehicleImage } from "@/components/vehicles/VehicleImage";
import type { VehicleCategory } from "@/db/schema";
import { cn } from "@/lib/utils";

interface Photo {
  id: string;
  fileKey: string;
  thumbKey: string | null;
}

/** One large photo with thumbnails; swipe or arrow keys move through, and it opens full screen. */
export function PhotoGallery({ photos, name, category }: { photos: Photo[]; name: string; category: VehicleCategory }) {
  const [index, setIndex] = useState(0);
  const [full, setFull] = useState(false);
  const [zoom, setZoom] = useState(false);
  const startX = useRef<number | null>(null);
  const photo = photos[index];

  if (!photo) return <VehicleImage category={category} className="h-full w-full object-cover" />;

  const go = (to: number) => {
    setIndex((to + photos.length) % photos.length);
    setZoom(false);
  };
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => {
      startX.current = e.clientX;
    },
    onPointerUp: (e: React.PointerEvent) => {
      const dx = startX.current == null ? 0 : e.clientX - startX.current;
      startX.current = null;
      if (Math.abs(dx) > 50 && photos.length > 1 && !zoom) go(index + (dx < 0 ? 1 : -1));
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (photos.length < 2) return;
      if (e.key === "ArrowLeft") go(index - 1);
      if (e.key === "ArrowRight") go(index + 1);
    },
  };
  const alt = `${name}, photo ${index + 1} of ${photos.length}`;
  const round = "inline-flex size-11 items-center justify-center rounded-full bg-ivory/95 text-asphalt hover:bg-ivory";
  const arrows = photos.length > 1 && (
    <>
      <button type="button" onClick={() => go(index - 1)} aria-label="Previous photo" className={cn(round, "absolute left-3 top-1/2 -translate-y-1/2")}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button type="button" onClick={() => go(index + 1)} aria-label="Next photo" className={cn(round, "absolute right-3 top-1/2 -translate-y-1/2")}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </>
  );

  return (
    <section aria-label={`Photos of ${name}`}>
      <div {...swipe} className="relative aspect-[16/10] touch-pan-y select-none overflow-hidden rounded-[10px] bg-ivory-deep ring-1 ring-asphalt/[0.06]">
        <VehicleImage fileKey={photo.fileKey} thumbKey={photo.thumbKey} alt={alt} sizes="(max-width: 1024px) 100vw, 900px" category={category} priority className="h-full w-full object-cover" />
        {arrows}
        <button type="button" onClick={() => setFull(true)} className="absolute bottom-3 right-3 inline-flex h-11 items-center gap-2 rounded-[6px] bg-ivory/95 px-4 text-[14px] font-medium text-asphalt hover:bg-ivory">
          <Expand className="size-4" aria-hidden /> <span className="tabular" aria-live="polite">{index + 1} of {photos.length}</span>
          <span className="sr-only">, open full screen</span>
        </button>
      </div>
      {photos.length > 1 && (
        <ul className="scrollbar-none mt-2 flex gap-2 overflow-x-auto p-0.5">
          {photos.map((p, i) => (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Photo ${i + 1}`}
                aria-current={i === index}
                className={cn("block h-16 w-24 overflow-hidden rounded-[6px]", i === index ? "ring-2 ring-expedition" : "opacity-75 hover:opacity-100")}
              >
                <VehicleImage fileKey={p.thumbKey ?? p.fileKey} category={category} caption={false} className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={full} onOpenChange={(open) => { setFull(open); setZoom(false); }}>
        <DialogContent {...swipe} className="h-dvh max-w-none grid-rows-[minmax(0,1fr)] rounded-none bg-asphalt p-0 sm:max-w-none [&_[data-slot=dialog-close]]:right-3 [&_[data-slot=dialog-close]]:top-3 [&_[data-slot=dialog-close]]:size-11 [&_[data-slot=dialog-close]]:rounded-full [&_[data-slot=dialog-close]]:bg-ivory/95 [&_[data-slot=dialog-close]]:text-asphalt">
          <DialogTitle className="sr-only">Photos of {name}</DialogTitle>
          <div className={cn("h-full w-full", zoom ? "overflow-auto" : "overflow-hidden")}>
            <VehicleImage fileKey={photo.fileKey} alt={alt} category={category} className={zoom ? "max-w-none w-[200vw] sm:w-[160vw]" : "h-full w-full object-contain"} />
          </div>
          {arrows}
          <button type="button" onClick={() => setZoom((z) => !z)} aria-pressed={zoom} aria-label={zoom ? "Zoom out" : "Zoom in"} className={cn(round, "absolute bottom-4 left-1/2 -translate-x-1/2")}>
            {zoom ? <ZoomOut className="size-5" aria-hidden /> : <ZoomIn className="size-5" aria-hidden />}
          </button>
        </DialogContent>
      </Dialog>
    </section>
  );
}

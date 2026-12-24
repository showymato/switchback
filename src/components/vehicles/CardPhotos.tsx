"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { VehicleCategory } from "@/db/schema";
import { VehicleImage } from "./VehicleImage";

/** The photos on a card. Only the shown one is loaded, so a page of cards stays light. */
export function CardPhotos({ images, category, priority, name }: { images: { fileKey: string; thumbKey?: string | null }[]; category: VehicleCategory; priority: boolean; name: string }) {
  const [index, setIndex] = useState(0);
  const photo = images[index];
  const step = (by: number) => setIndex((i) => (i + by + images.length) % images.length);
  const button = "absolute top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-ivory/95 text-asphalt opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100";
  return (
    <>
      <VehicleImage
        fileKey={photo?.fileKey}
        thumbKey={photo?.thumbKey}
        alt={photo ? `${name}, photo ${index + 1}` : ""}
        category={category}
        priority={priority}
        className="h-full w-full object-cover transition-transform duration-[900ms] ease-[var(--ease-out)] group-hover:scale-[1.04]"
      />
      {images.length > 1 && (
        <>
          <button type="button" onClick={() => step(-1)} aria-label={`Previous photo of ${name}`} className={`${button} left-2`}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={() => step(1)} aria-label={`Next photo of ${name}`} className={`${button} right-2`}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </>
      )}
    </>
  );
}

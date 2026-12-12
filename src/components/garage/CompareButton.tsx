"use client";

import { useState } from "react";
import { GitCompareArrows } from "lucide-react";
import { GARAGE_LIMIT, toggleInGarage, useGarage } from "@/lib/garage";
import { cn } from "@/lib/utils";

export function CompareButton({ slug, className }: { slug: string; className?: string }) {
  const list = useGarage("compare");
  const inList = list.includes(slug);
  const [full, setFull] = useState(false);
  return (
    <div className={className}>
      <button
        type="button"
        aria-pressed={inList}
        onClick={() => setFull(!toggleInGarage("compare", slug))}
        className={cn(
          "inline-flex h-10 items-center gap-2 rounded-[6px] border px-3.5 text-[14px] font-medium transition-colors",
          inList ? "border-alpine bg-alpine text-ivory" : "border-asphalt/15 text-asphalt hover:border-asphalt/40"
        )}
      >
        <GitCompareArrows className="size-4" strokeWidth={1.75} aria-hidden />
        {inList ? "In compare" : "Compare"}
      </button>
      {full && !inList && (
        <p role="status" className="mt-1.5 text-[12.5px] text-expedition-ink">
          You can compare up to {GARAGE_LIMIT.compare} vehicles. Remove one first.
        </p>
      )}
    </div>
  );
}

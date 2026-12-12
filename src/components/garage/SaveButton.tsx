"use client";

import { Heart } from "lucide-react";
import { toggleInGarage, useGarage } from "@/lib/garage";
import { cn } from "@/lib/utils";

export function SaveButton({
  slug,
  name,
  variant = "overlay",
  className,
}: {
  slug: string;
  name: string;
  variant?: "overlay" | "inline";
  className?: string;
}) {
  const saved = useGarage("saved").includes(slug);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleInGarage("saved", slug);
      }}
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-colors",
        variant === "overlay"
          ? "relative z-[2] size-9 rounded-full bg-ivory/95 text-asphalt shadow-sm hover:bg-ivory"
          : "h-10 rounded-[6px] border border-asphalt/15 px-3.5 text-[14px] font-medium text-asphalt hover:border-asphalt/40",
        className
      )}
    >
      <Heart
        className={cn("size-4 transition-transform", saved && "scale-110 fill-expedition text-expedition")}
        strokeWidth={1.75}
        aria-hidden
      />
      {variant === "inline" && (saved ? "Saved" : "Save")}
    </button>
  );
}

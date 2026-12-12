import { cn } from "@/lib/utils";
import { VehicleGlyph } from "@/components/brand/VehicleGlyph";
import type { VehicleCategory } from "@/db/schema";

/**
 * Shown until a partner uploads real photos of their own vehicle. A drawn silhouette
 * on a contour field — clearly an illustration, never passed off as the vehicle.
 */
export function VehiclePlaceholder({
  category,
  className,
  caption = true,
}: {
  category: VehicleCategory;
  className?: string;
  caption?: boolean;
}) {
  return (
    <div className={cn("relative isolate flex flex-col items-center justify-center gap-3 overflow-hidden bg-ivory-deep", className)} aria-hidden>
      <div className="contours absolute inset-0 -z-10 text-alpine opacity-[0.09]" />
      <VehicleGlyph category={category} strokeWidth={1.2} className="h-auto w-[58%] text-alpine/70" />
      {caption && (
        <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-olive-ink/80">
          Photo from partner pending
        </span>
      )}
    </div>
  );
}

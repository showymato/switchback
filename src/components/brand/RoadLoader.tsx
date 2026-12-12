import { cn } from "@/lib/utils";

/**
 * The GOibex loader: one continuous line climbs a run of switchback turns. Pure CSS
 * (no JS, no artificial delay) so it only ever appears while something is genuinely
 * loading. Under reduced motion the road is simply drawn, static.
 */
export function RoadLoader({ label = "Loading", className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex flex-col items-center gap-3 text-alpine", className)}>
      <svg viewBox="0 0 120 64" className="h-12 w-24" fill="none" aria-hidden>
        <path
          d="M8 58h70c10 0 10-12 0-12H38c-10 0-10-12 0-12h44c10 0 10-12 0-12H50c-8 0-8-10 0-10h22"
          stroke="currentColor"
          strokeOpacity="0.15"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8 58h70c10 0 10-12 0-12H38c-10 0-10-12 0-12h44c10 0 10-12 0-12H50c-8 0-8-10 0-10h22"
          stroke="var(--expedition)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          className="goibex-road-draw"
        />
      </svg>
      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-olive-ink">{label}</span>
    </div>
  );
}

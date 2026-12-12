import { cn } from "@/lib/utils";
import type { Category } from "@/lib/search";

/**
 * Side-profile line silhouettes, drawn for GOibex on a 96×48 grid with a shared
 * stroke, ground line and wheel rhythm so the four read as one family.
 */
const PATHS: Record<Category | "all", React.ReactNode> = {
  motorcycle: (
    <>
      <circle cx="21" cy="35" r="9" />
      <circle cx="75" cy="35" r="9" />
      <circle cx="21" cy="35" r="2" />
      <circle cx="75" cy="35" r="2" />
      <path d="M21 35 32 22h13" />
      <path d="M43 22c2-6.5 11-8 16.5-4.5" />
      <path d="M38 35l3.5-9h15l2 9" />
      <path d="M75 35 64.5 12.5" />
      <path d="M61 12.5h8" />
      <path d="M65 20.5l11.5 2" />
      <path d="M28 30.5 43 33" />
    </>
  ),
  scooter: (
    <>
      <circle cx="24" cy="37" r="7" />
      <circle cx="73" cy="37" r="7" />
      <path d="M15.5 34.5C15.5 25 25 20.5 38 20.5h11l3 14" />
      <path d="M29 20.5h20" />
      <path d="M52 34.5h10.5" />
      <path d="M62.5 34.5c0-8 2-14 6-17" />
      <path d="M73 37 67 11.5" />
      <path d="M63.5 11.5h8" />
    </>
  ),
  car: (
    <>
      <circle cx="26" cy="36" r="7" />
      <circle cx="71" cy="36" r="7" />
      <path d="M19 36h-8.5v-7.5c0-2 1.5-3.2 3.5-3.5l12-2L36 14h22l12 9.5 12 1.8c2.2.4 3.5 2 3.5 4.2V36H78" />
      <path d="M64 36H33" />
      <path d="M38.5 16.5 31 23h19v-6.5z" />
      <path d="M53.5 16.5V23H66l-8-6.5z" />
    </>
  ),
  suv: (
    <>
      <circle cx="25" cy="36" r="8" />
      <circle cx="72" cy="36" r="8" />
      <path d="M17 36H8.5V24H20l6-12.5h34V24h26v12h-6" />
      <path d="M64 36H33" />
      <path d="M29 14l-4 8h17v-8z" />
      <path d="M46 14v8h11v-8z" />
      <path d="M28 8.5h31" />
      <path d="M8.5 26.5h-3v8h3" />
    </>
  ),
  all: (
    <>
      <path d="M14 40h20c8 0 8-10 0-10H26c-8 0-8-10 0-10h36c8 0 8-10 0-10H48" />
      <circle cx="48" cy="10" r="2.5" />
      <path d="M8 44.5h80" strokeDasharray="2 4" />
    </>
  ),
};

export function VehicleGlyph({
  category,
  className,
  strokeWidth = 1.6,
  ground = true,
}: {
  category: Category | "all";
  className?: string;
  strokeWidth?: number;
  ground?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 96 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
      aria-hidden
    >
      {PATHS[category]}
      {ground && category !== "all" && <path d="M4 45.5h88" strokeOpacity="0.35" />}
    </svg>
  );
}

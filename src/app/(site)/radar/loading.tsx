import { RoadLoader } from "@/components/brand/RoadLoader";

export default function Loading() {
  return (
    <div className="relative flex h-[calc(100svh-var(--header-h))] items-center justify-center overflow-hidden bg-[#efece2]">
      <div aria-hidden className="contours absolute inset-0 text-alpine opacity-[0.08]" />
      <RoadLoader label="Scanning for rentals" className="relative" />
    </div>
  );
}

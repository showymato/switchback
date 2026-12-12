import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * GOibex lockup: the ibex-and-mountain mark beside the wordmark. Raster assets are cut
 * from the master logo (public/brand/*). `tone="light"` swaps the green for ivory for
 * use on photography and dark surfaces; the orange road stays orange in both.
 */
export function Logo({
  tone = "dark",
  className,
  markOnly = false,
  priority = false,
}: {
  tone?: "dark" | "light";
  className?: string;
  markOnly?: boolean;
  priority?: boolean;
}) {
  const suffix = tone === "light" ? "-light" : "";
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Image
        src={`/brand/goibex-mark${suffix}.png`}
        alt={markOnly ? "GOibex" : ""}
        width={461}
        height={320}
        priority={priority}
        className="h-[1.9em] w-auto"
      />
      {!markOnly && (
        <Image
          src={`/brand/goibex-wordmark${suffix}.png`}
          alt="GOibex"
          width={930}
          height={160}
          priority={priority}
          className="h-[0.95em] w-auto translate-y-[0.12em]"
        />
      )}
    </span>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GitCompareArrows, X } from "lucide-react";
import { clearGarage, useGarage } from "@/lib/garage";

/** Floating tray that appears once something is in compare. */
export function CompareTray() {
  const list = useGarage("compare");
  const pathname = usePathname();
  if (list.length === 0 || pathname.startsWith("/compare") || pathname.startsWith("/checkout")) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6">
      <div className="flex items-center gap-1 rounded-full bg-asphalt p-1.5 pl-4 text-ivory shadow-[0_12px_40px_-12px_rgb(0_0_0/0.5)]">
        <GitCompareArrows className="size-4 text-expedition" aria-hidden />
        <span className="px-2 text-[14px]">
          <span className="tabular font-semibold">{list.length}</span> in compare
        </span>
        <Link
          href={`/compare?v=${list.join(",")}`}
          className="rounded-full bg-expedition px-4 py-2 text-[14px] font-semibold text-asphalt hover:bg-[#f07a4b]"
        >
          Compare{list.length < 2 ? "" : ` ${list.length}`}
        </Link>
        <button
          type="button"
          onClick={() => clearGarage("compare")}
          aria-label="Clear compare"
          className="grid size-9 place-items-center rounded-full text-ivory/70 hover:bg-ivory/10 hover:text-ivory"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

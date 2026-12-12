import Link from "next/link";
import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { GarageGrid } from "@/components/garage/GarageGrid";

export const metadata: Metadata = { title: "Saved vehicles", robots: { index: false } };

export default function SavedPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-28 pt-12 sm:px-6 lg:px-10">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-olive-ink">Your shortlist</p>
      <h1 className="font-display mt-3 text-[clamp(2.4rem,1.6rem+3vw,4.25rem)] text-asphalt">Saved vehicles</h1>
      <p className="mt-3 max-w-xl text-[15.5px] text-olive-ink">
        Saved on this device only, no account needed. Listings a partner has since taken down drop off automatically.
      </p>

      <div className="mt-12">
        <GarageGrid
          list="saved"
          clearable
          emptyState={
            <div className="relative isolate overflow-hidden rounded-[10px] bg-ivory-deep px-6 py-16 text-center">
              <div aria-hidden className="contours absolute inset-0 -z-10 text-alpine opacity-[0.07]" />
              <Heart className="mx-auto size-7 text-expedition" strokeWidth={1.5} aria-hidden />
              <p className="mt-4 font-heading text-[22px] text-asphalt">Nothing saved yet</p>
              <p className="mx-auto mt-2 max-w-sm text-[15px] text-olive-ink">Tap the heart on any vehicle to keep it here while you decide.</p>
              <Link href="/vehicles" className="mt-6 inline-flex h-11 items-center rounded-[6px] bg-alpine px-5 text-[15px] font-semibold text-ivory hover:bg-alpine-deep">
                Browse vehicles
              </Link>
            </div>
          }
        />
      </div>

      <div className="mt-24">
        <GarageGrid list="recent" title="Recently viewed" limit={6} />
      </div>
    </div>
  );
}

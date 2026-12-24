import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { Destinations } from "@/components/home/Destinations";
import { PrelaunchNotice } from "@/components/site/PrelaunchNotice";
import { Hero } from "@/components/home/Hero";
import { CategoryCatalogue } from "@/components/home/CategoryCatalogue";
import { RadarPreview, type PreviewVehicle } from "@/components/home/RadarPreview";
import { VehicleCard } from "@/components/vehicles/VehicleCard";
import { Reveal } from "@/components/motion/Reveal";
import { GuideCard } from "@/components/field-guide/GuideCard";
import { FIELD_GUIDE } from "@/content/field-guide";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  getCategorySummary,
  getPickupAreas,
  getPublishedReviews,
  getTownStatuses,
  searchVehicles,
} from "@/server/queries/vehicles";
import { DEFAULT_CANCELLATION_POLICY } from "@/server/services/pricing";

// Every block degrades independently: if the database is unreachable the page still
// renders its editorial content and a working search, just without live inventory.
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    // Let Next's own control-flow errors (dynamic rendering, notFound) through.
    unstable_rethrow(err);
    console.error(`[home] ${label} unavailable`, err);
    return fallback;
  }
}

const P = DEFAULT_CANCELLATION_POLICY;

const FAQ = [
  {
    q: "Is the security deposit refundable?",
    a: "Yes. It’s paid with your booking, shown separately from the rental, and returned after the return inspection, minus only charges you’ve been shown evidence for. If you cancel before pickup, the deposit is refunded in full.",
  },
  {
    q: "What documents do I need?",
    a: "Your original driving licence for the vehicle category and one photo ID. We don’t ask for Aadhaar in particular. Some vehicles list extra requirements on their page. You’ll see them before you pay.",
  },
  {
    q: "Can I cancel?",
    a: `Yes, from your account. Under the default terms you get the full rental back if you cancel ${P.freeCancellationHours} hours or more before pickup, ${P.partialRefundPercent}% between ${P.partialRefundCutoffHours} and ${P.freeCancellationHours} hours, and none inside ${P.partialRefundCutoffHours} hours. The exact terms are shown before you pay.`,
  },
  {
    q: "Does a 4×4 mean I can drive any pass?",
    a: "No. Permits, seasonal closures and road conditions decide where you can go, not the vehicle. GOibex makes no claims about which roads are open on a given day. Check current conditions and permits locally before you set out.",
  },
  {
    q: "Is GOibex the rental company?",
    a: "GOibex is a booking marketplace. Vehicles are owned and operated by independent rental partners in Himachal, each reviewed before their first vehicle can be listed.",
  },
];

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [areas, summary, inventory, reviews, statuses] = await Promise.all([
    safe("areas", getPickupAreas, []),
    safe("category summary", getCategorySummary, {}),
    safe("inventory", () => searchVehicles({ sort: "recommended" }), []),
    safe("reviews", () => getPublishedReviews(3), []),
    safe("town status", getTownStatuses, new Map()),
  ]);

  const featured = inventory.slice(0, 6);
  const preview: PreviewVehicle[] = inventory
    .filter((v) => v.location && v.pickupLocationId)
    .map((v) => ({
      id: v.vehicle.id,
      slug: v.vehicle.slug,
      name: `${v.vehicle.make} ${v.vehicle.model}`,
      partnerName: v.partnerName,
      pricePaise: v.vehicle.dailyRatePaise,
      pickupLocationId: v.pickupLocationId!,
      pickupName: v.pickupName ?? v.pickupArea ?? "Pickup point",
      lat: v.location!.lat,
      lng: v.location!.lng,
    }));
  const partnerCount = new Set(inventory.map((v) => v.vehicle.partnerId)).size;

  return (
    <>
      <Hero areas={areas} />
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10"><PrelaunchNotice className="mt-10" /></div>

      {/* ------------------------------------------------ trust strip */}
      <section aria-label="Why book with GOibex" className="mx-auto max-w-[1400px] px-4 pt-14 sm:px-6 lg:px-10 lg:pt-16">
        <ul className="grid grid-cols-1 gap-x-10 gap-y-5 border-b border-asphalt/10 pb-12 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Reviewed partners", "Business and licence documents checked before a single vehicle goes live."],
            ["Prices up front", "Rental, delivery and refundable deposit shown apart. The total is what checkout charges."],
            ["Documented handover", "Odometer, fuel and photos recorded at pickup and again at return."],
            [`Free cancellation`, `Full rental refund up to ${P.freeCancellationHours} hours before pickup, under default terms.`],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-4">
              <span className="pt-0.5 font-mono text-[11px] text-expedition-ink">0{i + 1}</span>
              <span>
                <span className="block text-[15px] font-semibold">{t}</span>
                <span className="mt-1 block text-[14px] leading-relaxed text-olive-ink">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ------------------------------------------------ catalogue */}
      {featured.length > 0 && (
        <section aria-labelledby="ready-title" className="mx-auto max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10 lg:py-28">
          <div className="flex items-end justify-between gap-6">
            <Reveal>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">Ready to book</p>
              <h2 id="ready-title" className="mt-3 font-display text-[clamp(2.2rem,4.6vw,3.8rem)]">
                Ready when you are.
              </h2>
            </Reveal>
            <Link
              href="/vehicles"
              className="hidden h-11 shrink-0 items-center gap-2 rounded-[7px] border border-asphalt/20 px-5 text-[14px] font-semibold transition-colors hover:border-asphalt sm:inline-flex"
            >
              All {inventory.length} vehicles <ArrowRight className="size-4" />
            </Link>
          </div>
          <ul className="mt-12 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((v, i) => (
              <li key={v.vehicle.id}>
                <Reveal delay={Math.min(i, 2) * 0.06}>
                  <VehicleCard data={{ ...v, images: v.images.map((img) => ({ fileKey: img.fileKey, thumbKey: img.thumbKey })) }} />
                </Reveal>
              </li>
            ))}
          </ul>
          <Link href="/vehicles" className="mt-10 inline-flex h-12 w-full items-center justify-center gap-2 rounded-[7px] border border-asphalt/20 text-[15px] font-semibold sm:hidden">
            All {inventory.length} vehicles <ArrowRight className="size-4" />
          </Link>
        </section>
      )}

      <CategoryCatalogue summary={summary} />

      {/* ------------------------------------------------ Radar preview */}
      <section aria-labelledby="radar-title" className="bg-ivory-deep">
        <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-24 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-16 lg:px-10 lg:py-28">
          <Reveal>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-expedition-ink">GOibex Radar</p>
            <h2 id="radar-title" className="mt-3 font-display text-[clamp(2.2rem,4.6vw,3.8rem)]">
              Find your next ride around you.
            </h2>
            <p className="mt-5 max-w-md text-[16px] leading-relaxed text-olive-ink">
              Every pickup counter on a terrain map of Himachal, priced per day. Tap a pin to see what’s there, or let
              Radar sort rentals by how close they are to you. It only asks for your location when you press{" "}
              <em className="not-italic font-medium text-asphalt">Near me</em>.
            </p>
            <dl className="mt-8 grid max-w-sm grid-cols-2 gap-6 border-t border-asphalt/10 pt-6">
              <div>
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-olive-ink">Pickup points</dt>
                <dd className="mt-1 font-heading text-[28px] tabular">{new Set(preview.map((p) => p.pickupLocationId)).size}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-olive-ink">Partners</dt>
                <dd className="mt-1 font-heading text-[28px] tabular">{partnerCount}</dd>
              </div>
            </dl>
          </Reveal>
          <Reveal delay={0.1}>
            <RadarPreview vehicles={preview} />
          </Reveal>
        </div>
      </section>

      <Destinations areas={areas} statuses={statuses} />

      {/* ------------------------------------------------ editorial */}
      <section aria-labelledby="editorial-title" className="relative isolate overflow-hidden bg-asphalt text-ivory">
        <div className="absolute inset-0 -z-10">
          <Image
            src="/images/landing/scroll-2.jpg"
            alt="Vehicles climbing a run of hairpin switchbacks in mountain mist"
            fill
            sizes="100vw"
            className="goibex-parallax object-cover object-[50%_65%] opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-asphalt via-asphalt/30 to-asphalt/50" />
        </div>
        <div className="mx-auto flex min-h-[88svh] max-w-[1400px] flex-col justify-end px-4 pb-16 pt-40 sm:px-6 lg:px-10 lg:pb-24">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-ivory/70">Manali 32°14′N 77°11′E → Solang 32°19′N 77°09′E</p>
          <Reveal>
            <h2 id="editorial-title" className="mt-4 max-w-4xl font-display text-[clamp(2.8rem,8vw,7rem)]">
              The best roads aren’t straight.
            </h2>
          </Reveal>
          <div className="mt-8 grid gap-8 border-t border-ivory/20 pt-8 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <p className="max-w-md text-[16px] leading-relaxed text-ivory/80">
              Old Manali at first light. Solang by noon. Pine ridgelines, river-cut valleys and passes that open and
              close with the seasons. Pick the vehicle for the day you have in mind, and check conditions locally
              before you commit to a route.
            </p>
            <p className="max-w-sm text-[14px] leading-relaxed text-ivory/60">
              Weather changes fast at altitude. Road status, permits and closures are set by local authorities, not by
              GOibex or your rental partner.
            </p>
            <Link
              href="/safety"
              className="inline-flex h-12 items-center gap-2 self-start rounded-[7px] bg-ivory px-6 text-[15px] font-semibold text-asphalt transition-colors hover:bg-white md:self-auto"
            >
              Riding safely <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ how it works */}
      <section aria-labelledby="how-title" className="mx-auto max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">How it works</p>
            <h2 id="how-title" className="mt-3 font-display text-[clamp(2.2rem,4.6vw,3.8rem)]">
              Less planning.
              <br />
              More going.
            </h2>
            <Link href="/how-it-works" className="mt-8 inline-flex items-center gap-2 text-[15px] font-semibold text-alpine underline-offset-4 hover:underline">
              The full process <ArrowRight className="size-4" />
            </Link>
          </Reveal>
          <ol className="relative">
            {/* the route line */}
            <span aria-hidden className="absolute bottom-6 left-[15px] top-6 w-px bg-gradient-to-b from-expedition via-asphalt/20 to-asphalt/10" />
            {[
              ["Search", "Pick a vehicle, pickup area and dates. Availability is checked against the partner’s live calendar, not a cached list."],
              ["Reserve", "Add driver details. We hold the vehicle for 15 minutes while you pay. Rental, delivery and the refundable deposit are each shown on their own line."],
              ["Pick up", "Your partner walks round the vehicle with you and records odometer, fuel and photos. Both of you keep the record."],
              ["Return", "A matching check at return. Your deposit comes back, less only charges you’ve been shown evidence for."],
            ].map(([t, d], i) => (
              <li key={t} className="relative grid grid-cols-[32px_1fr] gap-6 pb-10 last:pb-0">
                <span className="relative z-10 flex size-8 items-center justify-center rounded-full border border-asphalt/15 bg-ivory font-mono text-[11px]">
                  {i + 1}
                </span>
                <Reveal delay={i * 0.06}>
                  <h3 className="font-heading text-[22px]">{t}</h3>
                  <p className="mt-2 max-w-lg text-[15.5px] leading-relaxed text-olive-ink">{d}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------ verification & policies */}
      <section aria-labelledby="trust-title" className="relative isolate overflow-hidden bg-alpine text-ivory">
        <div aria-hidden className="contours absolute inset-0 -z-10 text-ivory opacity-[0.06]" />
        <div className="mx-auto grid max-w-[1400px] gap-14 px-4 py-24 sm:px-6 lg:grid-cols-2 lg:px-10 lg:py-28">
          <Reveal>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-ivory/60">Verified, in writing</p>
            <h2 id="trust-title" className="mt-3 font-display text-[clamp(2.2rem,4.6vw,3.8rem)]">
              Trust is a process, not a badge.
            </h2>
            <p className="mt-6 max-w-md text-[16px] leading-relaxed text-ivory/75">
              A partner’s business details and licensing documents are reviewed by our team before their first vehicle
              can go live. Then every vehicle is reviewed on its own before it can be booked. The “verified” mark means
              exactly that.
            </p>
          </Reveal>
          <Reveal delay={0.08}>
            <dl className="divide-y divide-ivory/15 border-y border-ivory/15">
              {[
                ["Cancel 24 h+ before pickup", "Full rental refund"],
                [`${P.partialRefundCutoffHours}–${P.freeCancellationHours} h before pickup`, `${P.partialRefundPercent}% rental refund`],
                [`Inside ${P.partialRefundCutoffHours} h`, "No rental refund"],
                ["Security deposit, before pickup", "Always refunded in full"],
                ["After return", "Deposit back, minus evidenced charges only"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-6 py-4">
                  <dt className="text-[15px] text-ivory/75">{k}</dt>
                  <dd className="text-right font-mono text-[13px] text-ivory">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-[12.5px] text-ivory/55">
              Default platform terms. The terms for your booking are shown before you pay and don’t change afterwards.{" "}
              <Link href="/cancellation-policy" className="underline underline-offset-2">Read the policy</Link>.
            </p>
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------ real reviews only */}
      {reviews.length > 0 && (
        <section aria-labelledby="reviews-title" className="mx-auto max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">From travellers</p>
          <h2 id="reviews-title" className="mt-3 font-display text-[clamp(2rem,4vw,3.2rem)]">After the ride.</h2>
          <ul className="mt-10 grid gap-10 md:grid-cols-3">
            {reviews.map((r) => (
              <li key={r.id} className="border-t border-asphalt/15 pt-6">
                <p className="flex gap-0.5 text-expedition" aria-label={`${r.rating} out of 5`}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Star key={i} className="size-4" fill={i < r.rating ? "currentColor" : "none"} aria-hidden />
                  ))}
                </p>
                <blockquote className="mt-4 text-[17px] leading-relaxed">“{r.comment}”</blockquote>
                <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-olive-ink">
                  {r.firstName} · {r.make} {r.model}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ------------------------------------------------ field guide */}
      <section aria-labelledby="guide-title" className="mx-auto max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">Field Guide</p>
            <h2 id="guide-title" className="font-display mt-4 text-[clamp(2.2rem,1.5rem+3vw,4rem)] text-asphalt">
              Know the road first.
            </h2>
          </div>
          <Link href="/field-guide" className="inline-flex h-10 items-center gap-2 rounded-[6px] border border-asphalt/15 px-4 text-[14px] font-medium text-asphalt hover:border-asphalt/40">
            All guides <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <ul className="mt-12 grid gap-x-8 gap-y-12 md:grid-cols-3">
          {FIELD_GUIDE.slice(0, 3).map((a, i) => (
            <li key={a.slug}>
              <Reveal delay={i * 0.06}>
                <GuideCard article={a} />
              </Reveal>
            </li>
          ))}
        </ul>
      </section>

      {/* ------------------------------------------------ partners */}
      <section aria-labelledby="partner-title" className="mx-auto max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10 lg:py-28">
        <div className="grid gap-10 rounded-[14px] bg-ivory-deep p-8 sm:p-12 lg:grid-cols-[1.3fr_1fr] lg:items-end lg:p-16">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">For rental businesses in Himachal</p>
            <h2 id="partner-title" className="mt-3 font-display text-[clamp(2.2rem,4.6vw,3.8rem)]">Your fleet. More journeys.</h2>
            <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-olive-ink">
              List your vehicles, manage availability and pricing, and receive bookings in one dashboard. Applications
              are reviewed before approval, and each vehicle is checked before it’s published.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
            <Link href="/partner/apply" className="inline-flex h-12 items-center justify-center gap-2 rounded-[7px] bg-alpine px-6 text-[15px] font-semibold text-ivory hover:bg-alpine-deep">
              Apply to list your fleet <ArrowRight className="size-4" />
            </Link>
            <Link href="/partner" className="inline-flex h-12 items-center justify-center rounded-[7px] border border-asphalt/20 px-6 text-[15px] font-semibold hover:border-asphalt">
              How partnering works
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ FAQ */}
      <section aria-labelledby="faq-title" className="mx-auto max-w-[1400px] px-4 pb-28 sm:px-6 lg:px-10">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">Good to know</p>
            <h2 id="faq-title" className="mt-3 font-display text-[clamp(2rem,4vw,3.2rem)]">Questions, answered.</h2>
            <p className="mt-4 text-[15px] text-olive-ink">
              More in the <Link href="/help" className="font-medium text-alpine underline underline-offset-4">help centre</Link>, or <Link href="/contact" className="font-medium text-alpine underline underline-offset-4">contact us</Link>.
            </p>
          </div>
          <Accordion className="border-t border-asphalt/15">
            {FAQ.map((f) => (
              <AccordionItem key={f.q} value={f.q} className="border-b border-asphalt/15">
                <AccordionTrigger className="py-5 text-left text-[17px] font-medium hover:no-underline">{f.q}</AccordionTrigger>
                <AccordionContent className="pb-6 text-[15.5px] leading-relaxed text-olive-ink">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </>
  );
}

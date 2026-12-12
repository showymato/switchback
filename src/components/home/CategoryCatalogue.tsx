import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { VehicleGlyph } from "@/components/brand/VehicleGlyph";
import { Reveal } from "@/components/motion/Reveal";
import { CATEGORIES, CATEGORY_LABEL, CATEGORY_PATH, type Category } from "@/lib/search";
import { formatPaise } from "@/lib/format";
import { cn } from "@/lib/utils";

const ART: Record<Category, { src: string; alt: string; position: string }> = {
  motorcycle: { src: "/images/landing/scroll-1.jpg", alt: "Adventure motorcycle in a green Himalayan valley", position: "50% 62%" },
  scooter: { src: "/images/landing/viewfinder-1.jpg", alt: "Prayer flags strung across a mountain slope", position: "50% 50%" },
  car: { src: "/images/destination-himachal-valley.jpg", alt: "A winding mountain road seen through a car windscreen", position: "50% 70%" },
  suv: { src: "/images/landing/nav-suvs.jpg", alt: "A dark 4×4 on a wet mountain road in mist", position: "60% 60%" },
};

/**
 * An editorial catalogue rather than a card grid: one row per category, alternating
 * photograph and type, each with the real count and lowest listed day rate.
 */
export function CategoryCatalogue({
  summary,
}: {
  summary: Partial<Record<Category, { count: number; fromPaise: number }>>;
}) {
  return (
    <section aria-labelledby="categories-title" className="mx-auto max-w-[1400px] px-4 py-24 sm:px-6 lg:px-10 lg:py-32">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <Reveal>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-olive-ink">01 — The fleet</p>
          <h2 id="categories-title" className="mt-3 font-display text-[clamp(2.2rem,5vw,4.2rem)]">
            Two wheels or four.
          </h2>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="max-w-sm text-[15.5px] leading-relaxed text-olive-ink">
            Find your ride, take the keys and go. Every vehicle belongs to a partner we’ve reviewed — and every price
            you see is what checkout charges.
          </p>
        </Reveal>
      </div>

      <ul className="mt-14 divide-y divide-asphalt/10 border-y border-asphalt/10">
        {CATEGORIES.map((c, i) => {
          const s = summary[c];
          return (
            <li key={c}>
              <Link
                href={CATEGORY_PATH[c]}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-4 py-7 outline-none md:grid-cols-[3rem_minmax(0,1fr)_12rem_auto] md:py-8 xl:grid-cols-[4rem_minmax(0,1.25fr)_minmax(0,1fr)_14rem_auto]"
              >
                <span className="hidden font-mono text-[12px] text-olive-ink md:block">0{i + 1}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-4">
                    <VehicleGlyph
                      category={c}
                      className="h-8 w-16 text-alpine transition-transform duration-500 ease-[var(--ease-out)] group-hover:translate-x-2 group-focus-visible:translate-x-2"
                      strokeWidth={1.8}
                    />
                    <span className="whitespace-nowrap font-display text-[clamp(1.7rem,3vw,2.75rem)] transition-colors group-hover:text-alpine">
                      {CATEGORY_LABEL[c].many}
                    </span>
                  </span>
                  <span className="mt-1 block text-[15px] text-olive-ink xl:hidden">{CATEGORY_LABEL[c].line}</span>
                </span>
                <span className="hidden text-[16px] text-olive-ink xl:block">{CATEGORY_LABEL[c].line}</span>
                <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
                  <span className="relative block aspect-[16/9] overflow-hidden rounded-[6px] bg-ivory-deep md:aspect-[4/3]">
                    <Image
                      src={ART[c].src}
                      alt={ART[c].alt}
                      fill
                      sizes="(min-width: 768px) 14rem, 100vw"
                      className="object-cover grayscale-[35%] transition-[transform,filter] duration-700 ease-[var(--ease-out)] group-hover:scale-[1.06] group-hover:grayscale-0"
                      style={{ objectPosition: ART[c].position }}
                    />
                  </span>
                </span>
                <span className="flex items-center gap-4 text-right">
                  <span className={cn("font-mono text-[12px] leading-relaxed text-asphalt/80 tabular", !s && "text-olive-ink")}>
                    {s ? (
                      <>
                        {s.count} listed
                        <br />
                        from {formatPaise(s.fromPaise)}/day
                      </>
                    ) : (
                      <>
                        None listed
                        <br />
                        right now
                      </>
                    )}
                  </span>
                  <span className="inline-flex size-11 items-center justify-center rounded-full border border-asphalt/15 transition-[background-color,border-color,color] duration-300 group-hover:border-expedition group-hover:bg-expedition">
                    <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:rotate-45" aria-hidden />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

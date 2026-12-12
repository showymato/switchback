import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { FIELD_GUIDE } from "@/content/field-guide";
import { Reveal } from "@/components/motion/Reveal";
import { GuideCard } from "@/components/field-guide/GuideCard";

export const metadata: Metadata = {
  title: "Field Guide",
  description: "Practical guidance for renting and riding in Himachal: choosing a vehicle, altitude, permits and pickup day.",
};

export default function FieldGuidePage() {
  const [lead, ...rest] = FIELD_GUIDE;
  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-28 pt-12 sm:px-6 lg:px-10 lg:pt-16">
      <header className="max-w-3xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-expedition-ink">GOibex Field Guide</p>
        <h1 className="font-display mt-4 text-[clamp(2.75rem,1.8rem+4vw,5.5rem)] text-asphalt">Know the road before you ride it.</h1>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-olive-ink">
          Plain, practical notes for renting in Himachal, starting with the roads around Manali. Conditions change by the season and by the day, so we tell you what
          to check, not what to assume.
        </p>
      </header>

      <Reveal className="mt-14">
        <Link href={`/field-guide/${lead.slug}`} className="group grid overflow-hidden rounded-[12px] bg-asphalt text-ivory lg:grid-cols-[1.3fr_1fr]">
          <div className="relative aspect-[16/10] lg:aspect-auto lg:min-h-[420px]">
            <Image src={lead.image} alt={lead.imageAlt} fill priority sizes="(min-width:1024px) 60vw, 100vw" className="object-cover transition-transform duration-[1200ms] ease-[var(--ease-out)] group-hover:scale-[1.03]" />
          </div>
          <div className="flex flex-col justify-between gap-8 p-7 lg:p-10">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-expedition">
              {lead.kicker} · {lead.minutes} min read
            </p>
            <div>
              <h2 className="font-heading text-[clamp(1.75rem,1.3rem+1.6vw,2.6rem)] leading-[1.05]">{lead.title}</h2>
              <p className="mt-4 text-[16px] leading-relaxed text-ivory/75">{lead.dek}</p>
            </div>
            <span className="inline-flex items-center gap-2 text-[15px] font-medium">
              Read the guide <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden />
            </span>
          </div>
        </Link>
      </Reveal>

      <ul className="mt-14 grid gap-x-8 gap-y-14 md:grid-cols-3">
        {rest.map((a, i) => (
          <li key={a.slug}>
            <Reveal delay={i * 0.06}>
              <GuideCard article={a} />
            </Reveal>
          </li>
        ))}
      </ul>
    </div>
  );
}

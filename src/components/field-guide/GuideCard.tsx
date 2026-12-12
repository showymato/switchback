import Image from "next/image";
import Link from "next/link";
import type { GuideArticle } from "@/content/field-guide";

export function GuideCard({ article: a }: { article: GuideArticle }) {
  return (
    <Link href={`/field-guide/${a.slug}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[8px] bg-ivory-deep">
        <Image src={a.image} alt={a.imageAlt} fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover transition-transform duration-[1200ms] ease-[var(--ease-out)] group-hover:scale-[1.04]" />
      </div>
      <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-olive-ink">
        {a.kicker} · {a.minutes} min
      </p>
      <h3 className="mt-2 font-heading text-[21px] leading-tight text-asphalt group-hover:underline group-hover:decoration-expedition group-hover:underline-offset-4">
        {a.title}
      </h3>
      <p className="mt-2 text-[15px] leading-relaxed text-olive-ink">{a.dek}</p>
    </Link>
  );
}

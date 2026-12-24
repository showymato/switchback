import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Info } from "lucide-react";
import { FIELD_GUIDE, getGuide } from "@/content/field-guide";
import { GuideCard } from "@/components/field-guide/GuideCard";

export function generateStaticParams() {
  return FIELD_GUIDE.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/field-guide/[slug]">): Promise<Metadata> {
  const article = getGuide((await params).slug);
  if (!article) return { title: "Field Guide" };
  return { title: `${article.title} · Field Guide`, description: article.dek, alternates: { canonical: `/field-guide/${article.slug}` } };
}

export default async function GuideArticlePage({ params }: PageProps<"/field-guide/[slug]">) {
  const article = getGuide((await params).slug);
  if (!article) notFound();
  const others = FIELD_GUIDE.filter((a) => a.slug !== article.slug).slice(0, 3);

  return (
    <article className="pb-28">
      <header className="relative isolate -mt-[var(--header-h)] flex min-h-[70svh] items-end overflow-hidden bg-asphalt text-ivory">
        <Image src={article.image} alt={article.imageAlt} fill priority sizes="100vw" className="-z-10 object-cover opacity-70" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-asphalt via-asphalt/40 to-asphalt/30" />
        <div className="mx-auto w-full max-w-[1400px] px-4 pb-14 pt-32 sm:px-6 lg:px-10">
          <Link href="/field-guide" className="inline-flex items-center gap-1.5 text-[14px] text-ivory/75 hover:text-ivory">
            <ArrowLeft className="size-4" aria-hidden /> Field Guide
          </Link>
          <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.18em] text-expedition">
            {article.kicker} · {article.minutes} min read
          </p>
          <h1 className="font-display mt-4 max-w-4xl text-[clamp(2.4rem,1.6rem+3.6vw,5rem)]">{article.title}</h1>
          <p className="mt-5 max-w-2xl text-[18px] leading-relaxed text-ivory/80">{article.dek}</p>
        </div>
      </header>

      <div className="mx-auto max-w-[68ch] px-4 pt-14 sm:px-6">
        {article.body.map((b, i) => {
          if (b.type === "h")
            return (
              <h2 key={i} className="mt-12 font-heading text-[clamp(1.35rem,1.1rem+0.9vw,1.75rem)] text-asphalt">
                {b.text}
              </h2>
            );
          if (b.type === "list")
            return (
              <ul key={i} className="mt-4 space-y-2.5">
                {b.items.map((it) => (
                  <li key={it} className="flex gap-3 text-[17px] leading-relaxed text-asphalt/85">
                    <span aria-hidden className="mt-[0.7em] h-px w-3 shrink-0 bg-expedition" />
                    {it}
                  </li>
                ))}
              </ul>
            );
          if (b.type === "note")
            return (
              <p key={i} className="mt-10 flex gap-3 rounded-[8px] bg-alpine/[0.07] p-5 text-[15.5px] leading-relaxed text-asphalt">
                <Info className="mt-0.5 size-5 shrink-0 text-alpine" aria-hidden />
                {b.text}
              </p>
            );
          return (
            <p key={i} className={`${i === 0 ? "text-[19px]" : "mt-4 text-[17px]"} leading-relaxed text-asphalt/85`}>
              {b.text}
            </p>
          );
        })}

        <div className="mt-14 flex flex-wrap items-center gap-3 border-t border-asphalt/10 pt-8">
          <Link href="/vehicles" className="inline-flex h-11 items-center rounded-[6px] bg-alpine px-5 text-[15px] font-semibold text-ivory hover:bg-alpine-deep">
            Find a vehicle
          </Link>
          <Link href="/radar" className="inline-flex h-11 items-center rounded-[6px] border border-asphalt/15 px-5 text-[15px] font-medium text-asphalt hover:border-asphalt/40">
            Explore the map
          </Link>
        </div>
      </div>

      <section aria-labelledby="more-title" className="mx-auto mt-24 max-w-[1400px] px-4 sm:px-6 lg:px-10">
        <h2 id="more-title" className="font-heading text-[clamp(1.4rem,1.1rem+1vw,1.9rem)] text-asphalt">
          More from the Field Guide
        </h2>
        <ul className="mt-8 grid gap-x-8 gap-y-12 md:grid-cols-3">
          {others.map((a) => (
            <li key={a.slug}>
              <GuideCard article={a} />
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

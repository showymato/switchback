import type { Metadata } from "next";
import Link from "next/link";
import { POLICIES } from "@/content/legal";
import { getLatestApproved } from "@/server/services/legal";

export const metadata: Metadata = {
  title: "Policies",
  description: "Every GOibex policy in one place: bookings, refunds, deposits, privacy, partners and safety.",
  alternates: { canonical: "/legal" },
};

export default async function LegalIndexPage() {
  const approved = await getLatestApproved();
  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-24 pt-12 sm:px-6 lg:px-10">
      <h1 className="font-display text-[clamp(2.2rem,1.6rem+2.6vw,3.8rem)] text-asphalt">Policies</h1>
      <p className="mt-4 max-w-[60ch] text-[17px] leading-relaxed text-olive-ink">The rules for renting, listing and using GOibex. Your booking keeps the versions you accepted.</p>
      <ul className="mt-12 grid border-t border-asphalt/10 md:grid-cols-2 md:gap-x-12">
        {POLICIES.map((p) => (
          <li key={p.slug} className="border-b border-asphalt/10">
            <Link href={`/${p.slug}`} className="group block py-5">
              <span className="font-heading text-[18px] text-asphalt underline-offset-4 group-hover:underline">{p.title}</span>
              {!approved.has(p.slug) && <span className="ml-3 text-[13px] text-expedition-ink">Draft</span>}
              <span className="mt-1 block text-[14.5px] text-olive-ink">{p.summary}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PolicyBody } from "@/components/legal/PolicyBody";
import { PrintButton } from "@/components/checkout/PrintButton";
import { POLICY_BY_SLUG } from "@/content/legal";
import { policyHeadings } from "@/lib/policy-text";
import { formatDateIst } from "@/lib/format";
import { getPolicy, getPolicyHistory } from "@/server/services/legal";

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }): Promise<Metadata> {
  const { page } = await params;
  const policy = POLICY_BY_SLUG[page];
  if (!policy) return { title: "Page not found" };
  return { title: policy.title, description: policy.summary, alternates: { canonical: `/${page}` } };
}

/** Every policy page. The approved version from the database, or the draft with a clear label. */
export default async function PolicyPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const draft = Object.hasOwn(POLICY_BY_SLUG, page) ? POLICY_BY_SLUG[page] : null;
  const policy = draft && (await getPolicy(page));
  if (!draft || !policy) notFound();
  const history = await getPolicyHistory(page);
  const headings = policyHeadings(policy.body);

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-24 pt-12 sm:px-6 lg:px-10">
      <nav aria-label="Breadcrumb" className="text-[14px] text-olive-ink print:hidden">
        <Link href="/legal" className="underline-offset-4 hover:underline">All policies</Link>
      </nav>
      <header className="mt-6 max-w-[68ch]">
        <h1 className="font-display text-[clamp(2.2rem,1.6rem+2.6vw,3.8rem)] text-asphalt">{policy.title}</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-olive-ink">{draft.summary}</p>
        <p className="mt-4 text-[14px] text-olive-ink">
          {policy.status === "approved" ? `Version ${policy.version}, in effect from ${formatDateIst(policy.effectiveAt!)}` : "Draft, not yet in effect"}
        </p>
      </header>
      {policy.status === "draft" && (
        <p role="note" className="mt-6 max-w-[68ch] rounded-[8px] bg-expedition/10 px-5 py-4 text-[15px] leading-relaxed text-asphalt">
          This is a working draft. A lawyer hasn’t reviewed it, and paid bookings stay closed until an approved version replaces it.
        </p>
      )}
      <div className="mt-10 grid gap-12 lg:grid-cols-[240px_minmax(0,68ch)]">
        <aside className="print:hidden">
          <details open className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
            <summary className="cursor-pointer text-[14px] font-semibold text-asphalt">On this page</summary>
            <ul className="mt-3 max-h-[60svh] space-y-1 overflow-y-auto text-[14px]">
              {headings.map((h) => (
                <li key={h.id}><a href={`#${h.id}`} className="block py-1 text-olive-ink underline-offset-4 hover:text-asphalt hover:underline">{h.text}</a></li>
              ))}
            </ul>
          </details>
        </aside>
        <article className="text-[16px] leading-relaxed text-asphalt/85">
          <PolicyBody body={policy.body} />
          <footer className="mt-14 space-y-6 border-t border-asphalt/10 pt-8 text-[14.5px] print:hidden">
            <PrintButton />
            <div>
              <h2 className="font-semibold text-asphalt">Related</h2>
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                {draft.related.map((slug) => (
                  <li key={slug}><Link href={`/${slug}`} className="underline underline-offset-4">{POLICY_BY_SLUG[slug]?.title}</Link></li>
                ))}
              </ul>
            </div>
            {history.length > 0 && (
              <div>
                <h2 className="font-semibold text-asphalt">Versions</h2>
                <ul className="mt-2 space-y-1">
                  {history.map((v) => (
                    <li key={v.id}>Version {v.version}, {formatDateIst(v.effectiveAt ?? v.createdAt)}{v.changeNote ? `: ${v.changeNote}` : ""}</li>
                  ))}
                </ul>
              </div>
            )}
          </footer>
        </article>
      </div>
    </div>
  );
}

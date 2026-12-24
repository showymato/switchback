import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { getBusiness } from "@/server/services/settings";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Rent",
    links: [
      { href: "/motorcycles", label: "Motorcycles" },
      { href: "/scooters", label: "Scooters" },
      { href: "/cars", label: "Cars" },
      { href: "/suvs", label: "SUVs & 4×4" },
      { href: "/radar", label: "GOibex Radar" },
      { href: "/saved", label: "Saved vehicles" },
    ],
  },
  {
    title: "GOibex",
    links: [
      { href: "/about", label: "About" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/field-guide", label: "Field Guide" },
      { href: "/safety", label: "Safety" },
      { href: "/partner", label: "List your fleet" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/help", label: "Help centre" },
      { href: "/contact", label: "Contact" },
      { href: "/rental-requirements", label: "Rental requirements" },
      { href: "/grievance-redressal", label: "Grievances" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms & conditions" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/cancellation-policy", label: "Cancellation" },
      { href: "/refund-policy", label: "Refunds" },
      { href: "/security-deposit-policy", label: "Security deposit" },
      { href: "/legal", label: "All policies" },
    ],
  },
];

// Computed once at module load (build/boot), not per-render.
const COPYRIGHT_YEAR = new Date().getFullYear();

export async function SiteFooter() {
  let business = null;
  try {
    business = await getBusiness();
  } catch (err) {
    unstable_rethrow(err);
    console.error("[footer] business details unavailable", err);
  }
  const contact = business
    ? [
        business.supportEmail && { href: `mailto:${business.supportEmail}`, label: business.supportEmail },
        business.supportPhone && { href: `tel:${business.supportPhone.replace(/[^+\d]/g, "")}`, label: business.supportPhone },
        business.instagramUrl && { href: business.instagramUrl, label: "Instagram" },
        business.facebookUrl && { href: business.facebookUrl, label: "Facebook" },
        business.youtubeUrl && { href: business.youtubeUrl, label: "YouTube" },
      ].filter((c) => typeof c === "object")
    : [];
  return (
    <footer className="print:hidden relative isolate overflow-hidden bg-alpine-deep text-ivory">
      <div aria-hidden className="contours pointer-events-none absolute inset-0 -z-10 text-ivory opacity-[0.07]" />
      <div className="mx-auto max-w-[1400px] px-4 pb-28 pt-16 sm:px-6 lg:px-10 lg:pb-12 lg:pt-24">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <p className="font-display text-[clamp(2.6rem,6vw,5.5rem)] text-ivory">
              Take the
              <br />
              long way.
            </p>
            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-ivory/70">
              Motorcycles, scooters, cars and 4×4s from verified rental partners in Himachal Pradesh.
            </p>
            {contact.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-ivory/85">
                {contact.map((c) => (
                  <li key={c.href}><a href={c.href} rel="noopener" className="link-underline">{c.label}</a></li>
                ))}
              </ul>
            )}
            <Link
              href="/vehicles"
              className="mt-8 inline-flex h-12 items-center gap-2 rounded-[6px] bg-expedition px-6 text-[15px] font-semibold text-asphalt transition-colors hover:bg-[#f07a4a]"
            >
              Find my ride <span aria-hidden>→</span>
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h2 className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-ivory/50">{col.title}</h2>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="link-underline text-[15px] text-ivory/85 hover:text-ivory">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-6 border-t border-ivory/15 pt-8 lg:flex-row lg:items-end lg:justify-between">
          <Logo tone="light" className="text-[30px]" />
          <div className="space-y-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-ivory/50 lg:text-right">
            <p>{business?.registeredAddress || "Himachal Pradesh, India"}</p>
            <p>
              &copy; {COPYRIGHT_YEAR} {business?.legalName || "GOibex"}. Vehicles are owned and operated by independent, verified rental partners.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

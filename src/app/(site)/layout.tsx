import { SiteHeader } from "@/components/site/Header";
import { SiteFooter } from "@/components/site/Footer";
import { CompareTray } from "@/components/garage/CompareTray";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      {/* The header is fixed; content starts below it. Pages with a full-bleed hero pull
          themselves up under the (then transparent) header with -mt-[var(--header-h)]. */}
      <main id="main-content" tabIndex={-1} className="flex-1 pt-[var(--header-h)] outline-none">
        {children}
      </main>
      <SiteFooter />
      <CompareTray />
    </div>
  );
}

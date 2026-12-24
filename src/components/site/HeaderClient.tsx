"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, ChevronDown, Heart, Map, Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { VehicleGlyph } from "@/components/brand/VehicleGlyph";
import { CATEGORIES, CATEGORY_LABEL, CATEGORY_PATH } from "@/lib/search";
import { cn } from "@/lib/utils";
import { useGarage } from "@/lib/garage";

export interface AccountLink {
  href: string;
  label: string;
  signedIn: boolean;
}

const LINKS = [
  { href: "/radar", label: "Explore map" },
  { href: "/field-guide", label: "Field Guide" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/partner", label: "List your fleet" },
];

/** Routes whose first screen is full-bleed photography the header can sit on. */
function hasBleedHero(pathname: string) {
  return pathname === "/";
}

export function HeaderClient({ account }: { account: AccountLink }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hoverTimer = useRef<number>(0);
  const megaId = useId();
  const megaButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus whenever the route changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMegaOpen(false);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!megaOpen && !mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (megaOpen) megaButton.current?.focus();
      setMegaOpen(false);
      setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [megaOpen, mobileOpen]);

  useEffect(() => {
    document.documentElement.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [mobileOpen]);

  const openSoon = useCallback(() => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setMegaOpen(true), 90);
  }, []);
  const closeSoon = useCallback(() => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setMegaOpen(false), 160);
  }, []);

  const transparent = hasBleedHero(pathname) && !scrolled && !megaOpen && !mobileOpen;
  const onDark = transparent;

  const linkClass = cn(
    "relative inline-flex h-9 items-center rounded-[4px] px-3 text-[14px] font-medium transition-colors duration-200",
    onDark ? "text-ivory/90 hover:text-ivory hover:bg-ivory/10" : "text-asphalt/80 hover:text-asphalt hover:bg-asphalt/[0.05]"
  );

  return (
    <>
      <a
        href="#main-content"
        className="fixed left-3 top-3 z-[60] -translate-y-20 rounded-[4px] bg-asphalt px-4 py-2 text-sm text-ivory transition-transform focus:translate-y-0"
      >
        Skip to content
      </a>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 print:hidden transition-[background-color,box-shadow,border-color] duration-300",
          transparent
            ? "border-b border-transparent bg-transparent"
            : "border-b border-asphalt/10 bg-ivory/92 shadow-[0_1px_0_rgba(25,28,25,0.02)] backdrop-blur-md"
        )}
        onMouseLeave={closeSoon}
      >
        {transparent && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-28 bg-gradient-to-b from-asphalt/55 to-transparent"
          />
        )}
        <div className="mx-auto flex h-[var(--header-h)] max-w-[1400px] items-center gap-6 px-4 sm:px-6 lg:px-10">
          <Link href="/" aria-label="GOibex home" className="shrink-0 text-[22px]">
            <Logo tone={onDark ? "light" : "dark"} priority />
          </Link>

          <nav aria-label="Primary" className="hidden flex-1 items-center gap-1 lg:flex">
            <button
              ref={megaButton}
              type="button"
              className={cn(linkClass, megaOpen && "bg-asphalt/[0.05] text-asphalt")}
              aria-expanded={megaOpen}
              aria-controls={megaId}
              onClick={() => setMegaOpen((v) => !v)}
              onMouseEnter={openSoon}
            >
              Explore vehicles
              <ChevronDown
                className={cn("ml-1 size-3.5 transition-transform duration-300", megaOpen && "rotate-180")}
                aria-hidden
              />
            </button>
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={linkClass}
                aria-current={pathname === l.href ? "page" : undefined}
                onMouseEnter={closeSoon}
              >
                {l.label}
                {pathname === l.href && (
                  <span aria-hidden className="absolute inset-x-3 -bottom-[13px] h-[2px] bg-expedition" />
                )}
              </Link>
            ))}
          </nav>

          <div className="ml-auto hidden items-center gap-1 lg:flex">
            <SavedLink className={linkClass} onMouseEnter={closeSoon} />
            <Link href="/account/bookings" className={linkClass} onMouseEnter={closeSoon}>
              My bookings
            </Link>
            <Link
              href={account.href}
              onMouseEnter={closeSoon}
              className={cn(
                "ml-2 inline-flex h-9 items-center rounded-[4px] px-4 text-[14px] font-semibold transition-colors duration-200",
                onDark
                  ? "bg-ivory text-asphalt hover:bg-white"
                  : "bg-alpine text-ivory hover:bg-alpine-deep"
              )}
            >
              {account.label}
            </Link>
          </div>

          <button
            type="button"
            className={cn(
              "ml-auto inline-flex size-10 items-center justify-center rounded-[4px] lg:hidden",
              onDark ? "text-ivory hover:bg-ivory/10" : "text-asphalt hover:bg-asphalt/5"
            )}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {/* ------------------------------------------------ desktop mega menu */}
        <AnimatePresence>
          {megaOpen && (
            <motion.div
              id={megaId}
              key="mega"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-0 top-full hidden border-b border-asphalt/10 bg-ivory lg:block"
              onMouseEnter={openSoon}
            >
              <div className="mx-auto grid max-w-[1400px] grid-cols-[repeat(4,1fr)_minmax(220px,0.9fr)] gap-px px-10 py-8">
                {CATEGORIES.map((c, i) => (
                  <motion.div
                    key={c}
                    initial={reduce ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reduce ? 0 : 0.04 * i, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Link
                      href={CATEGORY_PATH[c]}
                      className="group flex h-full flex-col justify-between gap-6 rounded-[6px] p-5 transition-colors duration-200 hover:bg-ivory-deep focus-visible:bg-ivory-deep"
                    >
                      <VehicleGlyph
                        category={c}
                        className="h-14 w-28 text-alpine transition-transform duration-500 ease-[var(--ease-out)] group-hover:translate-x-1.5"
                      />
                      <span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-olive-ink">
                          0{i + 1}
                        </span>
                        <span className="mt-1 block font-heading text-[20px] leading-tight text-asphalt">
                          {CATEGORY_LABEL[c].many}
                        </span>
                        <span className="mt-1 block text-sm text-olive-ink">{CATEGORY_LABEL[c].line}</span>
                      </span>
                    </Link>
                  </motion.div>
                ))}
                <div className="flex flex-col justify-between border-l border-asphalt/10 pl-8">
                  <div className="space-y-1">
                    <Link
                      href="/vehicles"
                      className="group flex items-center justify-between rounded-[4px] py-2 text-[15px] font-medium text-asphalt"
                    >
                      All vehicles
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                    <Link
                      href="/radar"
                      className="group flex items-center justify-between rounded-[4px] py-2 text-[15px] font-medium text-asphalt"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Map className="size-4 text-expedition-ink" /> Find rentals on the map
                      </span>
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                  <p className="font-mono text-[11px] uppercase leading-relaxed tracking-[0.12em] text-olive-ink">
                    Verified local partners
                    <br />
                    Himachal Pradesh
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* --------------------------------------------------- mobile full menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-0 bottom-0 top-[var(--header-h)] z-40 overflow-y-auto bg-ivory lg:hidden"
          >
            <nav aria-label="Mobile" className="flex min-h-full flex-col px-4 pb-28 pt-4 sm:px-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-olive-ink">Explore vehicles</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {CATEGORIES.map((c, i) => (
                  <motion.div
                    key={c}
                    initial={reduce ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reduce ? 0 : 0.03 * i, duration: 0.3 }}
                  >
                    <Link
                      href={CATEGORY_PATH[c]}
                      className="flex min-h-28 flex-col justify-between rounded-[6px] border border-asphalt/10 bg-card p-4 active:bg-ivory-deep"
                    >
                      <VehicleGlyph category={c} className="h-9 w-[72px] text-alpine" />
                      <span className="font-heading text-[17px] leading-tight">{CATEGORY_LABEL[c].many}</span>
                    </Link>
                  </motion.div>
                ))}
              </div>
              <ul className="mt-6 divide-y divide-asphalt/10 border-y border-asphalt/10">
                {[
                  { href: "/vehicles", label: "All vehicles" },
                  ...LINKS,
                  { href: "/saved", label: "Saved vehicles" },
                  { href: "/account/bookings", label: "My bookings" },
                  { href: "/help", label: "Help" },
                ].map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="flex items-center justify-between py-4 text-[17px] font-medium text-asphalt"
                    >
                      {l.label}
                      <ArrowRight className="size-4 text-olive" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={account.href}
                className="mt-6 inline-flex h-12 items-center justify-center rounded-[6px] bg-alpine text-[15px] font-semibold text-ivory"
              >
                {account.label}
              </Link>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function SavedLink({ className, onMouseEnter }: { className: string; onMouseEnter: () => void }) {
  const count = useGarage("saved").length;
  return (
    <Link href="/saved" className={cn(className, "inline-flex items-center gap-1.5")} onMouseEnter={onMouseEnter}>
      <Heart className={cn("size-4", count > 0 && "fill-expedition text-expedition")} strokeWidth={1.75} aria-hidden />
      <span className="sr-only">Saved vehicles</span>
      {count > 0 && (
        <span className="tabular text-[13px]" aria-label={`${count} saved`}>
          {count}
        </span>
      )}
    </Link>
  );
}

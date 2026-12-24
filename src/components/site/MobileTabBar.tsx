"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Map, Ticket, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Home", icon: Compass, match: (p: string) => p === "/" },
  {
    href: "/vehicles",
    label: "Explore",
    icon: ExploreIcon,
    match: (p: string) => ["/vehicles", "/motorcycles", "/scooters", "/cars", "/suvs"].includes(p),
  },
  { href: "/radar", label: "Map", icon: Map, match: (p: string) => p === "/radar" },
  { href: "/account/bookings", label: "Bookings", icon: Ticket, match: (p: string) => p.startsWith("/account/bookings") },
];

function ExploreIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" className={className} aria-hidden>
      <circle cx="6.5" cy="16" r="3" />
      <circle cx="17.5" cy="16" r="3" />
      <path d="M6.5 16 10 9h5l2.5 7M9 9h2" />
    </svg>
  );
}

/** Pages with their own fixed bottom action (or a full-screen map) hide the tab bar. */
function hidden(pathname: string) {
  return pathname.startsWith("/vehicles/") || pathname.startsWith("/checkout") || pathname === "/radar";
}

export function MobileTabBar({ accountHref }: { accountHref: string }) {
  const pathname = usePathname();
  if (hidden(pathname)) return null;

  const tabs = [
    ...TABS,
    { href: accountHref, label: "Account", icon: UserRound, match: (p: string) => p === "/account" || p === "/login" },
  ];

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 print:hidden border-t border-asphalt/10 bg-ivory/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={label}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition-colors",
                  active ? "text-alpine" : "text-olive-ink"
                )}
              >
                <span className="relative">
                  <Icon className="size-[22px]" />
                  {active && <span aria-hidden className="absolute -right-1.5 -top-0.5 size-1.5 rounded-full bg-expedition" />}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

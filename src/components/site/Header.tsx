import { unstable_rethrow } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { HeaderClient, type AccountLink } from "./HeaderClient";
import { MobileTabBar } from "./MobileTabBar";

function accountFor(role?: string): AccountLink {
  if (!role) return { href: "/login", label: "Sign in", signedIn: false };
  if (role === "customer") return { href: "/account", label: "Account", signedIn: true };
  if (role.startsWith("partner")) return { href: "/partner/dashboard", label: "Partner dashboard", signedIn: true };
  return { href: "/admin/dashboard", label: "Admin", signedIn: true };
}

export async function SiteHeader() {
  // The header must render even if the session lookup fails (e.g. database
  // unreachable): fall back to the signed-out state rather than crashing every page.
  let role: string | undefined;
  try {
    role = (await getCurrentUser())?.role;
  } catch (err) {
    // Let Next's own control-flow errors (dynamic rendering, notFound) through.
    unstable_rethrow(err);
    console.error("[header] session lookup failed", err);
  }
  const account = accountFor(role);
  return (
    <>
      <HeaderClient account={account} />
      <MobileTabBar accountHref={account.href} />
    </>
  );
}

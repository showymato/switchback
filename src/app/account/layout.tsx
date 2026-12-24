import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { countUnread } from "@/server/queries/notifications";
import { DashboardShell, type DashboardNavItem } from "@/components/dashboard/DashboardShell";

const NAV_ITEMS: DashboardNavItem[] = [
  { href: "/account", label: "Overview", icon: "overview" },
  { href: "/account/bookings", label: "My bookings", icon: "bookings" },
  { href: "/saved", label: "Saved vehicles", icon: "saved" },
  { href: "/account/notifications", label: "Messages", icon: "notifications" },
  { href: "/account/support", label: "Support", icon: "support" },
  { href: "/account/profile", label: "Profile and security", icon: "profile" },
  { href: "/account/privacy", label: "Privacy", icon: "privacy" },
];

export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false } };

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role !== "customer") {
    redirect(user.role.startsWith("partner") ? "/partner/dashboard" : "/admin/dashboard");
  }

  const unread = await countUnread(user.id);
  const items = NAV_ITEMS.map((i) => (i.icon === "notifications" && unread > 0 ? { ...i, label: `Messages (${unread})` } : i));

  return (
    <DashboardShell brandLabel="Account" roleLabel="Traveller" navItems={items} userFullName={user.fullName}>
      {children}
    </DashboardShell>
  );
}

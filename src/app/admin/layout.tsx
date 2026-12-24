import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { DashboardShell, type DashboardNavItem } from "@/components/dashboard/DashboardShell";

const NAV_ITEMS: DashboardNavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/partners", label: "Partners", icon: "partners" },
  { href: "/admin/vehicles", label: "Vehicles", icon: "vehicles" },
  { href: "/admin/bookings", label: "Bookings", icon: "bookings" },
  { href: "/admin/support", label: "Support", icon: "support" },
  { href: "/admin/payments", label: "Payments", icon: "payments" },
  { href: "/admin/refunds", label: "Refunds", icon: "refunds" },
  { href: "/admin/deposits", label: "Deposit deductions", icon: "privacy" },
  { href: "/admin/disputes", label: "Disputes", icon: "disputes" },
  { href: "/admin/payouts", label: "Partner payouts", icon: "earnings" },
  { href: "/admin/reviews", label: "Reviews", icon: "reviews" },
  { href: "/admin/users", label: "Users", icon: "team" },
  { href: "/admin/requests", label: "Town requests", icon: "requests" },
  { href: "/admin/policies", label: "Policies", icon: "documents" },
  { href: "/admin/settings", label: "Settings and launch", icon: "settings" },
  { href: "/admin/audit-logs", label: "Audit logs", icon: "audit" },
];

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("admin", "super_admin");
  return (
    <DashboardShell brandLabel="Admin" roleLabel={user.role === "super_admin" ? "Super admin" : "Admin"} navItems={NAV_ITEMS} userFullName={user.fullName}>
      {children}
    </DashboardShell>
  );
}

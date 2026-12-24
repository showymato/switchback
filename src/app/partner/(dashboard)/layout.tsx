import type { Metadata } from "next";
import Link from "next/link";
import { partnerCan, requirePartnerPage, STAFF_ROLES, type PartnerPermission } from "@/server/partnerAccess";
import { countUnread } from "@/server/queries/notifications";
import { DashboardShell, type DashboardNavItem } from "@/components/dashboard/DashboardShell";
import { Notice, StatusBadge } from "@/components/dashboard/ui";

const NAV_ITEMS: (DashboardNavItem & { needs?: PartnerPermission })[] = [
  { href: "/partner/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/partner/bookings", label: "Bookings", icon: "bookings" },
  { href: "/partner/calendar", label: "Calendar", icon: "calendar", needs: "fleet" },
  { href: "/partner/vehicles", label: "Vehicles", icon: "vehicles", needs: "fleet" },
  { href: "/partner/locations", label: "Counters", icon: "locations", needs: "fleet" },
  { href: "/partner/earnings", label: "Earnings", icon: "earnings", needs: "finance" },
  { href: "/partner/reviews", label: "Reviews", icon: "reviews" },
  { href: "/partner/team", label: "Team", icon: "team", needs: "team" },
  { href: "/partner/verification", label: "Verification", icon: "documents", needs: "team" },
  { href: "/partner/notifications", label: "Messages", icon: "notifications" },
  { href: "/partner/support", label: "Support", icon: "support" },
];

export const metadata: Metadata = { title: "Partner portal", robots: { index: false, follow: false } };

export default async function PartnerLayout({ children }: { children: React.ReactNode }) {
  const { user, partner, role } = await requirePartnerPage();
  const unread = await countUnread(user.id);
  const items = NAV_ITEMS.filter((i) => !i.needs || partnerCan(role, i.needs)).map((i) => (i.icon === "notifications" && unread > 0 ? { ...i, label: `Messages (${unread})` } : i));
  const verify = (
    <Link href="/partner/verification" className="underline">
      Open verification
    </Link>
  );

  return (
    <DashboardShell brandLabel="Partner" roleLabel={role === "owner" ? "Owner" : STAFF_ROLES[role].label} navItems={items} userFullName={user.fullName}>
      {partner.status !== "approved" && (
        <Notice
          tone={partner.status === "rejected" || partner.status === "suspended" ? "danger" : "warning"}
          title={
            <>
              Business status <StatusBadge status={partner.status} />
            </>
          }
        >
          {partner.status === "draft" && <>Upload your documents, then submit your application. {verify}</>}
          {partner.status === "changes_required" && <>We need a change: {partner.rejectionReason} {verify}</>}
          {partner.status === "rejected" && <>Reason: {partner.rejectionReason} {verify}</>}
          {partner.status === "suspended" && <>Reason: {partner.suspensionReason}</>}
          {(partner.status === "submitted" || partner.status === "under_review") && <>We’re reviewing your business and documents. You can prepare vehicles in the meantime. They go live once both are approved.</>}
        </Notice>
      )}
      {children}
    </DashboardShell>
  );
}

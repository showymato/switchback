import { requireRole } from "@/lib/auth";
import { MANDATORY_POLICIES, POLICIES } from "@/content/legal";
import { getLatestApproved } from "@/server/services/legal";
import { PageHeader, Row, RowList, StatusBadge } from "@/components/dashboard/ui";
import { formatDateIst } from "@/lib/format";

export default async function AdminPoliciesPage() {
  await requireRole("admin", "super_admin");
  const approved = await getLatestApproved();
  return (
    <div>
      <PageHeader title="Policies" description="The drafts describe what GOibex does. A lawyer must review each one before you approve it. LEGAL_REVIEW.md lists the open questions." />
      <RowList>
        {POLICIES.map((p) => {
          const v = approved.get(p.slug);
          return <Row key={p.slug} href={`/admin/policies/${p.slug}`} title={p.title} meta={v ? `Version ${v.version}, ${formatDateIst(v.effectiveAt ?? v.createdAt)}, reviewed by ${v.reviewedBy}` : MANDATORY_POLICIES.includes(p.slug) ? "Needed before bookings can open" : "Optional for launch"} aside={<StatusBadge status={v ? "approved" : "draft"} />} />;
        })}
      </RowList>
    </div>
  );
}

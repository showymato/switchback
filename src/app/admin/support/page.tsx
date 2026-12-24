import { requireRole } from "@/lib/auth";
import { listCasesForAdmin } from "@/server/queries/admin";
import { EmptyState, PageHeader, PanelLink, Row, RowList, StatusBadge } from "@/components/dashboard/ui";
import { formatDateTimeIst, titleCase } from "@/lib/format";

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin", "super_admin");
  const closed = (await searchParams).closed === "1";
  const rows = await listCasesForAdmin(!closed);
  return (
    <div>
      <PageHeader title="Support" description={closed ? "Closed requests." : "Escalated and urgent first, then whoever has waited longest."} actions={<PanelLink href={closed ? "/admin/support" : "/admin/support?closed=1"}>{closed ? "Open requests" : "Closed requests"}</PanelLink>} />
      {rows.length === 0 ? (
        <EmptyState title={closed ? "No closed requests" : "No open requests"} />
      ) : (
        <RowList>
          {rows.map(({ case: c, ownerName, ownerRole }) => (
            <Row key={c.id} href={`/admin/support/${c.id}`} title={c.subject} meta={`${c.caseNumber}, ${ownerName} (${ownerRole === "customer" ? "traveller" : "partner"}), ${titleCase(c.category)}, updated ${formatDateTimeIst(c.updatedAt)}`} aside={<><StatusBadge status={c.status} />{["high", "urgent"].includes(c.priority) && <span className="text-xs text-destructive">{titleCase(c.priority)}</span>}</>} />
          ))}
        </RowList>
      )}
    </div>
  );
}

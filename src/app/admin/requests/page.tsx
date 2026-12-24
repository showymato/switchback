import { requireRole } from "@/lib/auth";
import { listLocationRequests } from "@/server/queries/admin";
import { markRequestHandledAction } from "@/server/actions/admin";
import { ActionButton } from "@/components/forms/ActionButton";
import { EmptyState, PageHeader, Panel, PanelLink } from "@/components/dashboard/ui";
import { formatDateTimeIst, titleCase } from "@/lib/format";

export default async function AdminRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireRole("admin", "super_admin");
  const handled = (await searchParams).done === "1";
  const rows = await listLocationRequests(handled);
  return (
    <div>
      <PageHeader title="Town requests" description="People who asked to hear about a town or need a vehicle there. Contact them only about that." actions={<PanelLink href={handled ? "/admin/requests" : "/admin/requests?done=1"}>{handled ? "Waiting" : "Dealt with"}</PanelLink>} />
      {rows.length === 0 ? (
        <EmptyState title={handled ? "None dealt with yet" : "No requests waiting"} />
      ) : (
        <div className="space-y-1">
          {rows.map((r) => (
            <Panel key={r.id} title={`${r.town}: ${r.kind === "notify" ? "tell me when it opens" : "vehicle needed"}`} action={handled ? undefined : <ActionButton action={markRequestHandledAction.bind(null, r.id)} success="Marked as dealt with">Dealt with</ActionButton>}>
              <p className="text-sm">{[r.name, r.email, r.phone].filter(Boolean).join(", ")}</p>
              {(r.category || r.startsOn) && <p className="mt-1 text-sm text-muted-foreground">{[r.category && titleCase(r.category), r.startsOn && `${r.startsOn} to ${r.endsOn ?? "open"}`].filter(Boolean).join(", ")}</p>}
              {r.message && <p className="mt-2 whitespace-pre-wrap text-sm">{r.message}</p>}
              <p className="mt-3 text-xs text-muted-foreground">Agreed to be contacted on {formatDateTimeIst(r.consentedAt)}</p>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

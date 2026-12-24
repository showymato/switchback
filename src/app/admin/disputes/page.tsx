import { requireRole } from "@/lib/auth";
import { listOpenDisputesForAdmin } from "@/server/queries/admin";
import { formatDateTimeIst } from "@/lib/format";
import { ActionForm, Field, SelectField, TextField } from "@/components/forms/ActionForm";
import { resolveDisputeAction } from "@/server/actions/admin";
import { EmptyState, PageHeader, Panel, PanelLink } from "@/components/dashboard/ui";

export default async function AdminDisputesPage() {
  await requireRole("admin", "super_admin");
  const items = await listOpenDisputesForAdmin();

  return (
    <div>
      <PageHeader eyebrow={`${items.length} open`} title="Disputes" description="Review the booking history and resolve each case." />
      {items.length === 0 ? (
        <EmptyState title="No open disputes" body="You're all caught up." />
      ) : (
        <div className="grid gap-1 lg:grid-cols-2">
          {items.map(({ dispute, booking, vehicle, customer }, i) => (
            <Panel
              key={dispute.id}
              eyebrow={`${booking.reference} · raised ${formatDateTimeIst(dispute.createdAt)}`}
              title={`${vehicle.make} ${vehicle.model} · ${customer.fullName}`}
              delay={Math.min(i, 4) * 0.04}
              className="border-t-[3px] border-orange"
            >
              <blockquote className="border-l-2 border-border pl-4 text-sm leading-relaxed text-foreground/85">{dispute.summary}</blockquote>
              <div className="mt-5">
                <PanelLink href={`/admin/bookings/${booking.id}`}>Booking record</PanelLink>
                <ActionForm action={resolveDisputeAction} submit="Close dispute" success="Dispute closed" className="mt-5">
                  <input type="hidden" name="disputeId" value={dispute.id} />
                  <SelectField name="outcome" label="Decision" empty="Choose" required options={[{ value: "completed", label: "No refund" }, { value: "refund_pending", label: "Refund part or all of the rental" }]} />
                  <Field name="refundAmountRupees" label="Refund, in rupees" hint="Only if you chose a refund. Deposits are decided separately." type="number" min={0} step="0.01" />
                  <TextField name="resolutionNotes" label="Explanation, shown to both sides" required minLength={5} />
                </ActionForm>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

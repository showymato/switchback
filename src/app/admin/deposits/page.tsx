import { requireRole } from "@/lib/auth";
import { listOpenDeductions } from "@/server/queries/admin";
import { decideChargeAction } from "@/server/actions/admin";
import { ChargeList } from "@/components/booking/RentalRecord";
import { ActionForm, Field, TextField } from "@/components/forms/ActionForm";
import { EmptyState, PageHeader, Panel, PanelLink } from "@/components/dashboard/ui";
import { formatPaise } from "@/lib/format";

export default async function AdminDepositsPage() {
  await requireRole("admin", "super_admin");
  const items = await listOpenDeductions();
  return (
    <div>
      <PageHeader title="Deposit deductions" description="Compare the pickup and return records before you decide. Whatever you don’t approve goes back to the traveller." />
      {items.length === 0 ? (
        <EmptyState title="No deductions to decide" />
      ) : (
        <div className="space-y-1">
          {items.map((i) => (
            <Panel key={i.charge.id} title={`${i.reference}: ${i.make} ${i.model}`} action={<PanelLink href={`/admin/bookings/${i.bookingId}`}>Pickup and return records</PanelLink>}>
              <p className="mb-4 text-sm text-muted-foreground">
                {i.partnerName} asked {i.customerName}
                {i.depositPaise != null && `. Deposit ${formatPaise(i.depositPaise)}`}
              </p>
              <ChargeList charges={[i.charge]} />
              <ActionForm action={decideChargeAction} submit="Record decision" success="Decision recorded" className="mt-5 max-w-md border-t border-border pt-5">
                <input type="hidden" name="chargeId" value={i.charge.id} />
                <Field name="approvedRupees" label="Amount to take from the deposit, in rupees" type="number" min={0} max={i.charge.amountPaise / 100} step="0.01" hint="Enter 0 to refuse it." required />
                <TextField name="reason" label="Reason, shown to both sides" required />
              </ActionForm>
            </Panel>
          ))}
        </div>
      )}
    </div>
  );
}

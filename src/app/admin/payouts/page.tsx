import { requireRole } from "@/lib/auth";
import { listPartnerBalances, listPayouts } from "@/server/queries/admin";
import { recordPayoutAction } from "@/server/actions/admin";
import { ActionForm, Field, SelectField } from "@/components/forms/ActionForm";
import { EmptyState, PageHeader, Panel, Row } from "@/components/dashboard/ui";
import { formatDateTimeIst, formatPaise } from "@/lib/format";

export default async function AdminPayoutsPage() {
  const admin = await requireRole("admin", "super_admin");
  const [balances, payouts] = await Promise.all([listPartnerBalances(), listPayouts()]);
  const owed = balances.filter((b) => b.balancePaise > 0);
  return (
    <div>
      <PageHeader title="Partner payouts" description="GOibex doesn’t send this money. Make the bank transfer first, then record it here so the partner’s balance is right." />
      <div className="grid gap-1 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-1">
          <Panel title="Balances" bodyClassName="p-0">
            {balances.map((b) => <Row key={b.id} href={`/admin/partners/${b.id}`} title={b.name} aside={<span className="font-medium tabular-nums">{formatPaise(b.balancePaise)}</span>} />)}
          </Panel>
          {payouts.length === 0 ? (
            <EmptyState title="No payouts recorded" />
          ) : (
            <Panel title="Recorded" bodyClassName="p-0">
              {payouts.map(({ payout, partnerName }) => <Row key={payout.id} title={partnerName} meta={`${formatDateTimeIst(payout.createdAt)}, reference ${payout.reference}`} aside={<span className="font-medium tabular-nums">{formatPaise(payout.amountPaise)}</span>} />)}
            </Panel>
          )}
        </div>
        <Panel title="Record a transfer">
          {admin.role !== "super_admin" ? (
            <p className="text-sm text-muted-foreground">Only a super admin can record payouts.</p>
          ) : owed.length === 0 ? (
            <p className="text-sm text-muted-foreground">No partner is owed anything.</p>
          ) : (
            <ActionForm action={recordPayoutAction} submit="Record payout" success="Payout recorded" reset>
              <SelectField name="partnerId" label="Partner" empty="Choose" required options={owed.map((b) => ({ value: b.id, label: `${b.name} (${formatPaise(b.balancePaise)})` }))} />
              <Field name="amountRupees" label="Amount, in rupees" type="number" min={1} step="0.01" required />
              <Field name="reference" label="Bank reference (UTR)" required minLength={4} />
            </ActionForm>
          )}
        </Panel>
      </div>
    </div>
  );
}

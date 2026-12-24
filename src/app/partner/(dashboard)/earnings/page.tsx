import { requirePartnerPage } from "@/server/partnerAccess";
import { getPartnerLedgerSummary, listPartnerPayouts } from "@/server/queries/partners";
import { Button } from "@/components/ui/button";
import { formatDateTimeIst, formatPaise, titleCase } from "@/lib/format";
import { EmptyState, PageHeader, Panel, Row, StatCard, StatGrid } from "@/components/dashboard/ui";

export default async function PartnerEarningsPage() {
  const { partner } = await requirePartnerPage("finance");

  const [{ totals, balance, entries }, payouts] = await Promise.all([getPartnerLedgerSummary(partner.id), listPartnerPayouts(partner.id)]);

  return (
    <div>
      <PageHeader
        eyebrow="Ledger"
        title="Earnings"
        description="Your balance grows as bookings are paid and drops when a refund or payout is recorded. GOibex pays out by bank transfer and records the reference here."
        actions={
          <Button render={<a href="/partner/earnings/statement" download />} nativeButton={false} variant="outline">
            Download statement
          </Button>
        }
      />

      <StatGrid className="mb-6">
        <StatCard index={1} label="Net balance" value={formatPaise(balance)} tone="orange" />
        {Object.entries(totals).map(([type, amount], i) => (
          <StatCard key={type} index={i + 2} label={titleCase(type)} value={formatPaise(amount)} delay={(i + 1) * 0.04} />
        ))}
      </StatGrid>

      {payouts.length > 0 && (
        <Panel title="Payouts" bodyClassName="p-0" className="mb-1">
          {payouts.map((p) => (
            <Row key={p.id} title={`Bank reference ${p.reference ?? "not recorded"}`} meta={formatDateTimeIst(p.processedAt ?? p.createdAt)} aside={<span className="font-heading text-base tabular-nums">{formatPaise(p.amountPaise)}</span>} />
          ))}
        </Panel>
      )}

      {entries.length === 0 ? (
        <EmptyState title="No ledger entries yet" body="Entries are added as bookings are paid, refunded or paid out." />
      ) : (
        <Panel title="Ledger entries" eyebrow={`${entries.length} entries`} bodyClassName="p-0">
          {entries.map((e) => (
            <Row
              key={e.id}
              title={e.description}
              meta={`${titleCase(e.type)} · ${formatDateTimeIst(e.createdAt)}`}
              aside={
                <span className={`font-heading text-base tabular-nums ${e.amountPaise < 0 ? "text-destructive" : "text-success"}`}>
                  {e.amountPaise > 0 ? "+" : ""}
                  {formatPaise(e.amountPaise)}
                </span>
              }
            />
          ))}
        </Panel>
      )}
    </div>
  );
}

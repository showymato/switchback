import { requireRole } from "@/lib/auth";
import { listPendingRefundsForAdmin } from "@/server/queries/admin";
import { formatPaise } from "@/lib/format";
import { ActionButton } from "@/components/forms/ActionButton";
import { processRefundAction } from "@/server/actions/admin";
import { EmptyState, PageHeader, Row, RowList, StatusBadge } from "@/components/dashboard/ui";

export default async function AdminRefundsPage() {
  await requireRole("admin", "super_admin");
  const items = await listPendingRefundsForAdmin();
  const total = items.reduce((sum, { refund }) => sum + refund.amountPaise, 0);

  return (
    <div>
      <PageHeader
        eyebrow={`${items.length} pending · ${formatPaise(total)}`}
        title="Refunds"
        description="Refunds are sent automatically. Anything still here is on its way or needs you."
      />
      {items.length === 0 ? (
        <EmptyState title="No pending refunds" body="You're all caught up." />
      ) : (
        <RowList>
          {items.map(({ refund, booking, vehicle }) => (
            <Row
              key={refund.id}
              title={`${booking.reference} · ${vehicle.make} ${vehicle.model}`}
              meta={
                <span className="inline-flex flex-wrap items-center gap-2">
                  <StatusBadge status={refund.status} />
                  {refund.failureReason ?? refund.reason}
                </span>
              }
              aside={
                <>
                  <span className="font-heading text-lg tabular-nums">{formatPaise(refund.amountPaise)}</span>
                  {refund.status !== "processing" && (
                    <ActionButton action={processRefundAction.bind(null, refund.id)} success="Refund sent" confirm={{ title: `Refund ${formatPaise(refund.amountPaise)}?`, body: `This sends the money back to the traveller’s original payment method for ${booking.reference}.`, label: "Send refund" }}>
                      {refund.status === "failed" ? "Try again" : "Send refund"}
                    </ActionButton>
                  )}
                </>
              }
            />
          ))}
        </RowList>
      )}
    </div>
  );
}

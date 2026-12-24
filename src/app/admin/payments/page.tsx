import { requireRole } from "@/lib/auth";
import { listPaymentsForAdmin } from "@/server/queries/admin";
import { reconcilePaymentsAction, resolvePaymentReviewAction } from "@/server/actions/admin";
import { ActionButton } from "@/components/forms/ActionButton";
import { ReasonButton } from "@/components/forms/ReasonButton";
import { EmptyState, PageHeader, Panel, Row, RowList, StatusBadge } from "@/components/dashboard/ui";
import { formatDateTimeIst, formatPaise } from "@/lib/format";

export default async function AdminPaymentsPage() {
  await requireRole("admin", "super_admin");
  const rows = await listPaymentsForAdmin();
  const review = rows.filter((r) => r.payment.reviewStatus === "needs_review");

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Asking Razorpay again picks up payments whose confirmation never reached us."
        actions={<ActionButton action={reconcilePaymentsAction} success="Checked unfinished payments with Razorpay">Check unfinished payments</ActionButton>}
      />
      {review.length > 0 && (
        <div className="mb-6 space-y-1">
          {review.map(({ payment, reference }) => (
            <Panel key={payment.id} title={`${reference}: ${formatPaise(payment.amountPaise)}`} action={<StatusBadge status="needs_review" />}>
              <p className="mb-4 text-sm">{payment.reviewNote}</p>
              <ReasonButton action={resolvePaymentReviewAction} fields={{ paymentId: payment.id }} label="Mark as dealt with" reasonLabel="What did you do?" success="Payment closed" />
            </Panel>
          ))}
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyState title="No payments yet" />
      ) : (
        <RowList>
          {rows.map(({ payment, reference }) => (
            <Row
              key={payment.id}
              href={`/admin/bookings/${payment.bookingId}`}
              title={reference}
              meta={`${formatDateTimeIst(payment.createdAt)}${payment.isSandbox ? ", test payment" : ""}${payment.failureReason ? `, ${payment.failureReason}` : ""}`}
              aside={<><span className="font-medium tabular-nums">{formatPaise(payment.amountPaise)}</span><StatusBadge status={payment.status} /></>}
            />
          ))}
        </RowList>
      )}
    </div>
  );
}

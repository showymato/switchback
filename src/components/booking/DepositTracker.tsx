import type { DepositStatus } from "@/db/schema";
import { Line, StatusBadge } from "@/components/dashboard/ui";
import { formatPaise } from "@/lib/format";
import { depositPosition } from "@/server/services/deposits";

const MEANING: Record<DepositStatus, string> = {
  held: "GOibex is holding your deposit. The rental partner doesn’t have it.",
  return_inspection: "The partner is checking the vehicle.",
  deduction_proposed: "The partner has asked to keep part of it. Accept or dispute each deduction below. The rest is being refunded now.",
  disputed: "GOibex is looking at the deduction you disputed. The part nobody disputes is being refunded now.",
  refund_processing: "Your refund has been sent for processing. How quickly it lands depends on your bank.",
  refund_failed: "A refund didn’t go through. We’ve been told and will retry it. You don’t need to pay anything.",
  partially_refunded: "Settled. The remaining amount was refunded.",
  refunded: "Settled. The whole deposit was refunded.",
  fully_deducted: "Settled. The whole deposit was used for the deductions below.",
};

export function DepositTracker({
  deposit,
  charges,
  refunds,
}: {
  deposit: { amountPaise: number; status: DepositStatus };
  charges: { reviewStatus: string; amountPaise: number; approvedAmountPaise: number | null }[];
  refunds: { kind: string; status: string; amountPaise: number }[];
}) {
  const returned = refunds.filter((r) => r.kind === "deposit" && r.status === "completed").reduce((sum, r) => sum + r.amountPaise, 0);
  const position = depositPosition({ depositPaise: deposit.amountPaise, charges, refundedPaise: 0 });
  return (
    <div>
      <StatusBadge status={deposit.status} size="lg" />
      <p className="mt-3 text-sm text-muted-foreground">{MEANING[deposit.status]}</p>
      <div className="mt-4">
        <Line label="Paid" value={formatPaise(deposit.amountPaise)} />
        {position.underReviewPaise > 0 && <Line label="Asked for by the partner" value={formatPaise(position.underReviewPaise)} />}
        {position.deductedPaise > 0 && <Line label="Deducted" value={formatPaise(position.deductedPaise)} />}
        {returned > 0 && <Line label="Refunded" value={formatPaise(returned)} strong />}
      </div>
    </div>
  );
}

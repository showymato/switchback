import type { CancellationPolicy } from "@/server/services/cancellation";
import { formatDateTimeIst } from "@/lib/format";
import { refundDeadlines } from "@/lib/refund-deadlines";

export function RefundDeadlines({ policy, pickupAt, now }: { policy: CancellationPolicy; pickupAt: Date; now: Date }) {
  return (
    <ul className="space-y-2 text-sm">
      {refundDeadlines(policy, pickupAt, now).map((d) => (
        <li key={d.percent} className="flex flex-wrap justify-between gap-x-4">
          <span>{d.percent === 0 ? "After that, until pickup" : `Cancel by ${formatDateTimeIst(d.until)}`}</span>
          <span className="font-medium">{d.percent === 0 ? "No rental refund" : `${d.percent}% of the rental back`}</span>
        </li>
      ))}
      <li className="text-muted-foreground">Your deposit always comes back in full if you cancel before pickup.</li>
    </ul>
  );
}

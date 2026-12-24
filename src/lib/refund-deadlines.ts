import type { CancellationPolicy } from "@/server/services/cancellation";

/** The policy as real moments for one pickup time, leaving out any that have already passed. */
export function refundDeadlines(policy: CancellationPolicy, pickupAt: Date, now: Date) {
  const before = (hours: number) => new Date(pickupAt.getTime() - hours * 3_600_000);
  return [
    { until: before(policy.freeCancellationHours), percent: 100 },
    { until: before(policy.partialRefundCutoffHours), percent: policy.partialRefundPercent },
    { until: pickupAt, percent: 0 },
  ].filter((d) => d.until >= now);
}

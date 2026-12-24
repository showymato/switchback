import { handleSchedule } from "@vercel/schedules";
import { releaseAllExpiredHolds } from "@/server/services/availability";
import { flushEmails } from "@/server/services/notifications";
import { reconcileOpenPayments } from "@/server/services/payments";
import { purgeRateLimits } from "@/server/services/rateLimit";
import { retryPendingRefunds } from "@/server/services/refunds";

export const maxDuration = 120;

/**
 * Housekeeping, every 15 minutes (vercel.json). Vercel makes this function private, so only its
 * scheduler can call it. Every job is safe to repeat, and one failing doesn't stop the others.
 */
export const POST = handleSchedule(async () => {
  const jobs = {
    // Before holds expire, so a payment that did arrive is matched first.
    payments: reconcileOpenPayments,
    holds: releaseAllExpiredHolds,
    refunds: retryPendingRefunds,
    emails: () => flushEmails(100),
    rateLimits: purgeRateLimits,
  };
  const report: Record<string, unknown> = {};
  let failed = false;
  for (const [name, job] of Object.entries(jobs)) {
    try {
      report[name] = (await job()) ?? "done";
    } catch (err) {
      failed = true;
      console.error(`[cron] ${name} failed`, err);
      report[name] = "failed";
    }
  }
  console.log("[cron]", JSON.stringify(report));
  if (failed) throw new Error("A housekeeping job failed. See the log above.");
});

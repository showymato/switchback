import { formatTime, nowIstMinutes, timeToMinutes } from "./dates";

/** Why a pickup or return time doesn't suit the counter, or null if both do. Times are IST. */
export function counterHoursProblem(counter: { openingTime: string; closingTime: string }, startsAt: Date, endsAt: Date): string | null {
  const open = timeToMinutes(counter.openingTime);
  const close = timeToMinutes(counter.closingTime);
  // Unreadable or overnight hours: don't turn a customer away over a data-entry problem.
  if (!Number.isFinite(open) || !Number.isFinite(close) || close <= open) return null;
  const outside = (d: Date) => nowIstMinutes(d) < open || nowIstMinutes(d) > close;
  const which = outside(startsAt) ? "Pickup" : outside(endsAt) ? "Return" : null;
  return which && `${which} must be while the counter is open: ${formatTime(counter.openingTime)} to ${formatTime(counter.closingTime)}.`;
}

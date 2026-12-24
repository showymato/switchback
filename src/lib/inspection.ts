import { formatPaise } from "@/server/services/pricing";

export const ACCESSORIES = [
  { key: "documents", label: "Vehicle documents" },
  { key: "spare", label: "Spare wheel or puncture kit" },
  { key: "tools", label: "Tool kit" },
  { key: "helmets", label: "Helmets" },
  { key: "charger", label: "Phone mount or charger" },
  { key: "first_aid", label: "First-aid kit" },
] as const;

export function extraKmCharge(input: { drivenKm: number | null; includedKm: number | null; ratePaise: number | null }) {
  const { drivenKm, includedKm, ratePaise } = input;
  if (drivenKm == null || includedKm == null || !ratePaise || drivenKm <= includedKm) return null;
  const extra = drivenKm - includedKm;
  return { amountPaise: extra * ratePaise, reason: `${extra} km over the ${includedKm} km included, at ${formatPaise(ratePaise)} per km` };
}

const GRACE_MINUTES = 30;

/** Matches the late-return policy: nothing for 30 minutes, then each hour or part of an hour. */
export function lateReturnCharge(input: { dueAt: Date; returnedAt: Date; ratePaise: number | null }) {
  const minutes = Math.floor((input.returnedAt.getTime() - input.dueAt.getTime()) / 60_000);
  if (!input.ratePaise || minutes <= GRACE_MINUTES) return null;
  const hours = Math.ceil(minutes / 60);
  return { amountPaise: hours * input.ratePaise, reason: `Returned ${hours} ${hours === 1 ? "hour" : "hours"} late, at ${formatPaise(input.ratePaise)} per hour` };
}

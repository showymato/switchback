import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getPartnerForUser } from "@/server/queries/partners";
import type { StaffRole } from "@/db/schema";

export type PartnerRole = "owner" | StaffRole;
export type PartnerPermission = "bookings" | "handover" | "fleet" | "finance" | "team";

const PERMISSIONS: Record<PartnerRole, PartnerPermission[]> = {
  owner: ["bookings", "handover", "fleet", "finance", "team"],
  manager: ["bookings", "handover", "fleet"],
  counter: ["bookings", "handover"],
  finance: ["bookings", "finance"],
};

export const STAFF_ROLES: Record<StaffRole, { label: string; can: string }> = {
  manager: { label: "Manager", can: "Bookings, handovers, vehicles and calendar" },
  counter: { label: "Counter", can: "Bookings and handovers" },
  finance: { label: "Finance", can: "Bookings, earnings and statements" },
};

export function partnerCan(role: PartnerRole, permission: PartnerPermission) {
  return PERMISSIONS[role].includes(permission);
}

export class PartnerAccessError extends Error {}

/** For pages: signed-in partner user with this permission, or a redirect to somewhere they may be. */
export async function requirePartnerPage(permission?: PartnerPermission) {
  const user = await requireRole("partner_owner", "partner_staff");
  const access = await getPartnerForUser(user.id);
  if (!access) redirect("/");
  if (permission && !partnerCan(access.role, permission)) redirect("/partner/dashboard");
  return { user, ...access };
}

/** For actions and API routes: throws instead of redirecting, so the form can show why. */
export async function requirePartner(permission: PartnerPermission) {
  const user = await requireRole("partner_owner", "partner_staff");
  const access = await getPartnerForUser(user.id);
  if (!access) throw new PartnerAccessError("Your account isn’t linked to a rental business.");
  if (!partnerCan(access.role, permission)) throw new PartnerAccessError("Your role doesn’t allow this. Ask the business owner.");
  return { user, ...access };
}

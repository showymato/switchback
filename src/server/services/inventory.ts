import { and, count, eq } from "drizzle-orm";
import type { DbClient } from "@/db";
import { partnerDocuments, vehicleDocuments, vehicleImages, type Vehicle } from "@/db/schema";
import { DOCUMENT_TYPES } from "@/lib/documents";
import { getOperations, photoMinimumFor } from "./settings";

function missing(required: string[], docs: { documentType: string; status: string; expiresOn: Date | null }[]) {
  const now = new Date();
  return required.filter((type) => !docs.some((d) => d.documentType === type && d.status === "approved" && (!d.expiresOn || d.expiresOn > now)));
}

const names = (types: string[]) => types.map((t) => DOCUMENT_TYPES[t]?.label ?? t).join(", ");

/** What still stands between this vehicle and a real booking, or null if nothing does. */
export async function listingBlocker(tx: DbClient, vehicle: Pick<Vehicle, "id" | "category">): Promise<string | null> {
  const ops = await getOperations();
  const [{ photos }] = await tx.select({ photos: count() }).from(vehicleImages).where(eq(vehicleImages.vehicleId, vehicle.id));
  const needed = photoMinimumFor(ops, vehicle.category);
  if (photos < needed) return `Needs at least ${needed} photos of the actual vehicle (has ${photos}).`;
  const docs = await tx.select().from(vehicleDocuments).where(eq(vehicleDocuments.vehicleId, vehicle.id));
  const gaps = missing(ops.requiredVehicleDocuments, docs);
  return gaps.length > 0 ? `Needs an approved, in-date document: ${names(gaps)}.` : null;
}

export async function partnerBlocker(tx: DbClient, partnerId: string): Promise<string | null> {
  const ops = await getOperations();
  const docs = await tx.select().from(partnerDocuments).where(and(eq(partnerDocuments.partnerId, partnerId), eq(partnerDocuments.ownerType, "partner")));
  const gaps = missing(ops.requiredPartnerDocuments, docs);
  return gaps.length > 0 ? `Needs an approved, in-date document: ${names(gaps)}.` : null;
}

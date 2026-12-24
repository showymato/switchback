"use server";

import { z } from "zod";
import { searchVehicles } from "@/server/queries/vehicles";
import type { VehicleCardData } from "@/components/vehicles/VehicleCard";

const slugsSchema = z.array(z.string().regex(/^[a-z0-9-]{1,120}$/)).max(30);

/**
 * Looks up public listings for the browser-side saved / recent / compare lists.
 * Only published, listed vehicles from approved partners come back; order follows
 * the order the visitor saved them in.
 */
export async function getGarageVehiclesAction(slugs: string[]): Promise<VehicleCardData[]> {
  const parsed = slugsSchema.safeParse(slugs);
  if (!parsed.success || parsed.data.length === 0) return [];
  const rows = await searchVehicles({ slugs: parsed.data });
  const bySlug = new Map(rows.map((r) => [r.vehicle.slug, r]));
  return parsed.data.flatMap((slug) => {
    const r = bySlug.get(slug);
    if (!r) return [];
    return [
      {
        vehicle: r.vehicle,
        partnerName: r.partnerName,
        partnerStatus: r.partnerStatus,
        pickupTown: r.pickupTown,
        pickupArea: r.pickupArea,
        images: r.images.map((i) => ({ fileKey: i.fileKey, thumbKey: i.thumbKey })),
        isDemo: r.isDemo,
        rating: r.rating,
        fourByFour: r.fourByFour,
      },
    ];
  });
}

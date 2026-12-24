import { eq } from "drizzle-orm";
import { cache } from "react";
import { z } from "zod";
import { db } from "@/db";
import { systemSettings, type VehicleCategory } from "@/db/schema";

const optional = z.string().trim().max(300).default("");
const optionalUrl = z.string().trim().max(300).refine((v) => v === "" || /^https:\/\//.test(v), "Links must start with https://").default("");

/** Real business details, entered by a super admin. Blank means "not provided", and is never shown or guessed. */
export const businessSchema = z.object({
  legalName: optional,
  supportEmail: z.string().trim().max(200).refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid support email").default(""),
  supportPhone: optional,
  whatsappNumber: z.string().trim().refine((v) => v === "" || /^\+?[0-9 ]{10,16}$/.test(v), "WhatsApp number must include the country code").default(""),
  supportHours: optional,
  emergencyPhone: optional,
  registeredAddress: optional,
  operatingAddress: optional,
  grievanceName: optional,
  grievanceDesignation: optional,
  grievanceEmail: z.string().trim().max(200).refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid grievance email").default(""),
  grievancePhone: optional,
  gstin: z.string().trim().toUpperCase().refine((v) => v === "" || /^[0-9A-Z]{15}$/.test(v), "GSTIN has 15 characters").default(""),
  instagramUrl: optionalUrl,
  facebookUrl: optionalUrl,
  youtubeUrl: optionalUrl,
});
export type BusinessSettings = z.infer<typeof businessSchema>;

export const operationsSchema = z.object({
  /** The commercial on-switch. Bookings also need every readiness check to pass. */
  bookingsEnabled: z.boolean().default(false),
  photoMinimum: z
    .object({
      motorcycle: z.coerce.number().int().min(1).max(20).default(5),
      scooter: z.coerce.number().int().min(1).max(20).default(5),
      car: z.coerce.number().int().min(1).max(20).default(8),
      suv: z.coerce.number().int().min(1).max(20).default(8),
    })
    .default({ motorcycle: 5, scooter: 5, car: 8, suv: 8 }),
  requiredPartnerDocuments: z.array(z.string()).default(["business_registration", "rental_licence"]),
  requiredVehicleDocuments: z.array(z.string()).default(["registration_certificate", "insurance"]),
  holdMinutes: z.coerce.number().int().min(5).max(60).default(15),
});
export type OperationsSettings = z.infer<typeof operationsSchema>;

async function read<T>(key: string, schema: z.ZodType<T>): Promise<T> {
  const [row] = await db.select({ value: systemSettings.value }).from(systemSettings).where(eq(systemSettings.key, key)).limit(1);
  const parsed = schema.safeParse(row?.value ?? {});
  return parsed.success ? parsed.data : schema.parse({});
}

export const getBusiness = cache(() => read("business", businessSchema));
export const getOperations = cache(() => read("operations", operationsSchema));

export async function saveSetting(key: "business" | "operations", value: unknown, userId: string) {
  await db
    .insert(systemSettings)
    .values({ key, value, updatedByUserId: userId })
    .onConflictDoUpdate({ target: systemSettings.key, set: { value, updatedByUserId: userId, updatedAt: new Date() } });
}

export function photoMinimumFor(ops: OperationsSettings, category: VehicleCategory) {
  return ops.photoMinimum[category];
}

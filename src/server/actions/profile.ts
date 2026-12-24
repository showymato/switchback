"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { customerProfiles, notifications, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import type { ActionResult } from "./auth";
import { filled, invalid, phoneField } from "./shared";

const profileSchema = z.object({
  fullName: z.string("Enter your full name").trim().min(2, "Enter your full name").max(120),
  phone: phoneField,
  drivingLicenceNumber: z.string().trim().max(40).optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactPhone: phoneField.optional(),
});

export async function updateProfileAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { fullName, phone, drivingLicenceNumber, emergencyContactName, emergencyContactPhone } = parsed.data;

  await db.transaction(async (tx) => {
    await tx.update(users).set({ fullName, phone, updatedAt: new Date() }).where(eq(users.id, user.id));
    const values = {
      drivingLicenceNumber: drivingLicenceNumber ?? null,
      emergencyContactName: emergencyContactName ?? null,
      emergencyContactPhone: emergencyContactPhone ?? null,
      notificationEmail: formData.get("notificationEmail") === "on",
      updatedAt: new Date(),
    };
    await tx.insert(customerProfiles).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: customerProfiles.userId, set: values });
  });
  revalidatePath("/account/profile");
  return { ok: true, data: undefined };
}

export async function requestAccountDeletionAction(): Promise<ActionResult> {
  const user = await requireUser();
  await db.update(users).set({ deletionRequestedAt: new Date() }).where(eq(users.id, user.id));
  revalidatePath("/account", "layout");
  return { ok: true, data: undefined };
}

export async function cancelDeletionRequestAction(): Promise<ActionResult> {
  const user = await requireUser();
  await db.update(users).set({ deletionRequestedAt: null }).where(eq(users.id, user.id));
  revalidatePath("/account", "layout");
  return { ok: true, data: undefined };
}

export async function markNotificationsReadAction(): Promise<void> {
  const user = await requireUser();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  revalidatePath("/account", "layout");
  revalidatePath("/partner", "layout");
}

"use server";

import { LOCATION_CONSENT } from "@/lib/consent";
import crypto from "crypto";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminAuditLogs, bookings, locationRequests, privateFiles, supportCases, supportMessages, users, vehicles } from "@/db/schema";
import { requireRole, requireUser, type SessionUser } from "@/lib/auth";
import { TOWN_NAMES } from "@/lib/himachal";
import { isUuid } from "@/lib/ids";
import { getPartnerForUser } from "@/server/queries/partners";
import { flushEmails, notify, notifyAdmins } from "@/server/services/notifications";
import { clientIp, takeAttempt, TOO_MANY } from "@/server/services/rateLimit";
import type { ActionResult } from "./auth";
import { attempt, filled, FormError, invalid, phoneField } from "./shared";

const caseSchema = z.object({
  category: z.enum(supportCases.category.enumValues, "Choose what this is about"),
  subject: z.string("Give your request a short subject").trim().min(4, "Give your request a short subject").max(150),
  body: z.string("Describe the problem").trim().min(10, "Describe the problem in a bit more detail").max(5000),
  bookingId: z.string().optional(),
});

/** A booking the person is actually part of, as customer or partner. */
async function relatedBooking(user: SessionUser, bookingId?: string) {
  if (!bookingId) return null;
  const [row] = isUuid(bookingId)
    ? await db.select({ id: bookings.id, customerId: bookings.customerUserId, partnerId: vehicles.partnerId }).from(bookings).innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id)).where(eq(bookings.id, bookingId)).limit(1)
    : [];
  const partner = user.role.startsWith("partner") ? await getPartnerForUser(user.id) : null;
  if (!row || (row.customerId !== user.id && row.partnerId !== partner?.partner.id)) throw new FormError("Choose one of your own bookings.");
  return row.id;
}

/** Only files this person uploaded for support. */
async function attachments(userId: string, formData: FormData) {
  const wanted = formData.getAll("fileIds").filter(isUuid).slice(0, 6);
  if (wanted.length === 0) return [];
  const rows = await db.select({ id: privateFiles.id }).from(privateFiles).where(and(inArray(privateFiles.id, wanted), eq(privateFiles.uploadedByUserId, userId), eq(privateFiles.purpose, "support")));
  return rows.map((r) => r.id);
}

export async function createSupportCaseAction(_prev: ActionResult<{ id: string }> | null, formData: FormData): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();
  const parsed = caseSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  const result = await attempt(async () => {
    if (!(await takeAttempt(`support:${user.id}`, 10, 3600))) throw new FormError(TOO_MANY);
    const bookingId = await relatedBooking(user, parsed.data.bookingId);
    const files = await attachments(user.id, formData);
    return db.transaction(async (tx) => {
      const [row] = await tx
        .insert(supportCases)
        .values({
          caseNumber: `SC-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
          bookingId,
          createdByUserId: user.id,
          category: parsed.data.category,
          priority: parsed.data.category === "breakdown_or_incident" || parsed.data.category === "partner_no_show" ? "urgent" : "normal",
          subject: parsed.data.subject,
        })
        .returning();
      await tx.insert(supportMessages).values({ supportCaseId: row.id, authorUserId: user.id, body: parsed.data.body, attachmentFileKeys: files });
      await notifyAdmins(tx, { template: "support.opened", key: row.id, subject: `${row.caseNumber}: ${row.subject}`, body: parsed.data.body.slice(0, 300), href: `/admin/support/${row.id}` });
      return { id: row.id };
    });
  });
  if (!result.ok) return result;
  after(() => flushEmails(10));
  redirect(`${user.role.startsWith("partner") ? "/partner" : "/account"}/support/${result.data.id}`);
}

/** A reply from the customer or partner who opened the case. Replying to a closed case reopens it. */
export async function replyToCaseAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return attempt(async () => {
    const caseId = formData.get("caseId");
    const body = String(formData.get("body") ?? "").trim();
    if (body.length < 2) throw new FormError("Write a message.");
    if (!(await takeAttempt(`support-reply:${user.id}`, 30, 3600))) throw new FormError(TOO_MANY);
    const [row] = isUuid(caseId) ? await db.select().from(supportCases).where(eq(supportCases.id, caseId)).limit(1) : [];
    if (!row || row.createdByUserId !== user.id) throw new FormError("Request not found.");
    const files = await attachments(user.id, formData);
    await db.transaction(async (tx) => {
      const [message] = await tx.insert(supportMessages).values({ supportCaseId: row.id, authorUserId: user.id, body: body.slice(0, 5000), attachmentFileKeys: files }).returning({ id: supportMessages.id });
      if (row.status !== "escalated") await tx.update(supportCases).set({ status: "open", resolvedAt: null, updatedAt: new Date() }).where(eq(supportCases.id, row.id));
      await notifyAdmins(tx, { template: "support.reply", key: message.id, subject: `Reply on ${row.caseNumber}`, body: body.slice(0, 300), href: `/admin/support/${row.id}` });
    });
    after(() => flushEmails(10));
    revalidatePath("/account/support", "layout");
    revalidatePath("/partner/support", "layout");
    return undefined;
  });
}

export async function updateCaseAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const admin = await requireRole("admin", "super_admin");
  const parsed = z
    .object({
      caseId: z.string().refine(isUuid, "Request not found"),
      status: z.enum(supportCases.status.enumValues),
      priority: z.enum(supportCases.priority.enumValues),
      assignedToUserId: z.string().refine(isUuid).optional(),
      body: z.string().trim().max(5000).optional(),
      internal: z.literal("on").optional(),
    })
    .safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  const d = parsed.data;
  return attempt(async () => {
    await db.transaction(async (tx) => {
      const [row] = await tx.select().from(supportCases).where(eq(supportCases.id, d.caseId)).limit(1).for("update");
      if (!row) throw new FormError("Request not found.");
      if (d.assignedToUserId) {
        const [assignee] = await tx.select({ role: users.role }).from(users).where(eq(users.id, d.assignedToUserId)).limit(1);
        if (!assignee || !["admin", "super_admin"].includes(assignee.role)) throw new FormError("Cases can only be assigned to admins.");
      }
      const done = d.status === "resolved" || d.status === "closed";
      await tx.update(supportCases).set({ status: d.status, priority: d.priority, assignedToUserId: d.assignedToUserId ?? null, resolvedAt: done ? (row.resolvedAt ?? new Date()) : null, updatedAt: new Date() }).where(eq(supportCases.id, row.id));
      if (d.body) {
        const [message] = await tx.insert(supportMessages).values({ supportCaseId: row.id, authorUserId: admin.id, body: d.body, isInternal: d.internal === "on" }).returning({ id: supportMessages.id });
        if (!d.internal) {
          const [owner] = await tx.select({ role: users.role }).from(users).where(eq(users.id, row.createdByUserId)).limit(1);
          await notify(tx, {
            userId: row.createdByUserId, template: "support.answered", key: message.id, subject: `Reply to ${row.caseNumber}`, body: d.body.slice(0, 600),
            href: `${owner.role.startsWith("partner") ? "/partner" : "/account"}/support/${row.id}`, essential: true,
          });
        }
      }
      await tx.insert(adminAuditLogs).values({ actorUserId: admin.id, action: "support.update", targetType: "support_case", targetId: row.id, metadata: { status: d.status, priority: d.priority, internalNote: Boolean(d.internal) } });
    });
    after(() => flushEmails(10));
    revalidatePath("/admin/support", "layout");
    return undefined;
  });
}


const locationSchema = z.object({
  town: z.enum(TOWN_NAMES, "Choose a town"),
  kind: z.enum(["notify", "vehicle_request"]),
  name: z.string().trim().max(120).optional(),
  email: z.string("Enter your email").trim().toLowerCase().email("Enter a valid email"),
  phone: phoneField.optional(),
  category: z.enum(["motorcycle", "scooter", "car", "suv"]).optional(),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  message: z.string().trim().max(1000).optional(),
  consent: z.literal("on", "Tick the box so we may contact you"),
});

export async function requestLocationAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = locationSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await takeAttempt(`location:${await clientIp()}`, 10, 3600))) return { ok: false, error: TOO_MANY };
  const { town, kind, name, email, phone, category, startsOn, endsOn, message } = parsed.data;
  await db.insert(locationRequests).values({ town, kind, name, email, phone, category, startsOn, endsOn, message, consentText: LOCATION_CONSENT });
  return { ok: true, data: undefined };
}

export async function reportListingAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  return attempt(async () => {
    const slug = String(formData.get("slug") ?? "");
    const body = String(formData.get("body") ?? "").trim();
    if (body.length < 10) throw new FormError("Tell us what’s wrong with this listing.");
    if (!(await takeAttempt(`report:${user.id}`, 10, 3600))) throw new FormError(TOO_MANY);
    const [vehicle] = await db.select().from(vehicles).where(eq(vehicles.slug, slug)).limit(1);
    if (!vehicle) throw new FormError("Listing not found.");
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(supportCases).values({ caseNumber: `SC-${crypto.randomBytes(4).toString("hex").toUpperCase()}`, createdByUserId: user.id, category: "complaint", subject: `Listing report: ${vehicle.make} ${vehicle.model}` }).returning();
      await tx.insert(supportMessages).values({ supportCaseId: row.id, authorUserId: user.id, body: `${body.slice(0, 3000)}\n\nListing: /vehicles/${vehicle.slug}` });
      await notifyAdmins(tx, { template: "listing.reported", key: row.id, subject: row.subject, body: body.slice(0, 300), href: `/admin/support/${row.id}` });
    });
    return undefined;
  });
}

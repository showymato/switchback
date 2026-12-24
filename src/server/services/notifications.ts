import { and, asc, eq, inArray, lt, lte, sql } from "drizzle-orm";
import { db, type DbClient } from "@/db";
import { customerProfiles, notifications, partnerMembers, partners, users } from "@/db/schema";
import { appUrl, isProduction } from "@/lib/env";

export interface NotifyInput {
  userId: string;
  /** Machine name of the event, e.g. "booking.confirmed". */
  template: string;
  subject: string;
  body: string;
  href?: string;
  /** Same event + same person + same key is only ever sent once. */
  key: string;
  /** Account and money messages that go out whatever the person's email preference is. */
  essential?: boolean;
  /** For one-time links, which must not sit in the in-app list. */
  emailOnly?: boolean;
}

/**
 * Writes the in-app message and queues the email in the caller's transaction, so a message
 * exists exactly when the change it describes was saved. Emails go out from flushEmails().
 */
export async function notify(tx: DbClient, input: NotifyInput) {
  const [person] = await tx
    .select({ wantsEmail: customerProfiles.notificationEmail })
    .from(users)
    .leftJoin(customerProfiles, eq(customerProfiles.userId, users.id))
    .where(eq(users.id, input.userId))
    .limit(1);
  if (!person) return;

  const base = { userId: input.userId, template: input.template, subject: input.subject, body: input.body, href: input.href };
  const dedupe = `${input.template}:${input.userId}:${input.key}`;
  const rows: (typeof notifications.$inferInsert)[] = [];
  if (!input.emailOnly) rows.push({ ...base, channel: "in_app", dedupeKey: `app:${dedupe}`, status: "sent", sentAt: new Date() });
  if (input.essential || person.wantsEmail !== false) rows.push({ ...base, channel: "email", dedupeKey: `email:${dedupe}` });
  if (rows.length === 0) return;
  await tx.insert(notifications).values(rows).onConflictDoNothing({ target: notifications.dedupeKey });
}

/** Owner plus managers of a partner business. */
export async function notifyPartner(tx: DbClient, partnerId: string, input: Omit<NotifyInput, "userId">) {
  const [partner] = await tx.select({ owner: partners.ownerUserId }).from(partners).where(eq(partners.id, partnerId)).limit(1);
  if (!partner) return;
  const managers = await tx
    .select({ id: partnerMembers.userId })
    .from(partnerMembers)
    .where(and(eq(partnerMembers.partnerId, partnerId), eq(partnerMembers.staffRole, "manager")));
  for (const id of new Set([partner.owner, ...managers.map((m) => m.id)])) await notify(tx, { ...input, userId: id });
}

export async function notifyAdmins(tx: DbClient, input: Omit<NotifyInput, "userId">) {
  const admins = await tx
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.role, ["admin", "super_admin"]), eq(users.isActive, true)));
  for (const a of admins) await notify(tx, { ...input, userId: a.id });
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function renderEmail(n: { subject: string; body: string; href: string | null }) {
  const link = n.href ? appUrl(n.href) : null;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f5f3eb;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#191c19">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fbfaf5;border-radius:10px"><tr><td style="padding:28px 32px">
<p style="margin:0 0 24px;font-size:20px;font-weight:700">GO<span style="color:#b04a1e">ibex</span></p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.25">${escape(n.subject)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.6;white-space:pre-line">${escape(n.body)}</p>
${link ? `<a href="${escape(link)}" style="display:inline-block;background:#e96a38;color:#191c19;text-decoration:none;font-weight:700;font-size:15px;padding:12px 20px;border-radius:6px">Open in GOibex</a>` : ""}
</td></tr></table></body></html>`;
  return { html, text: `${n.subject}\n\n${n.body}${link ? `\n\n${link}` : ""}\n\nGOibex` };
}

const MAX_ATTEMPTS = 5;

/** Emails leave only from the live site, or where EMAIL_SEND_OUTSIDE_PRODUCTION is set on purpose. */
function emailEnabled() {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return false;
  return isProduction() || process.env.EMAIL_SEND_OUTSIDE_PRODUCTION === "true";
}

export async function flushEmails(limit = 25) {
  const enabled = emailEnabled();
  // Claimed one by one with a future retry time, so two runs at once never send the same row.
  const due = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.channel, "email"), eq(notifications.status, "queued"), lte(notifications.nextAttemptAt, new Date())))
    .orderBy(asc(notifications.createdAt))
    .limit(limit);
  let sent = 0;
  for (const { id } of due) {
    const [row] = await db
      .update(notifications)
      .set({
        attempts: sql`${notifications.attempts} + 1`,
        nextAttemptAt: sql`now() + (interval '2 minutes' * power(3, ${notifications.attempts}))`,
      })
      .where(and(eq(notifications.id, id), eq(notifications.status, "queued"), lte(notifications.nextAttemptAt, new Date()), lt(notifications.attempts, MAX_ATTEMPTS)))
      .returning();
    if (!row) continue;
    if (!enabled) {
      await db.update(notifications).set({ status: "skipped", failureReason: "Email is not switched on in this environment" }).where(eq(notifications.id, id));
      continue;
    }
    const [user] = await db.select({ email: users.email, isActive: users.isActive }).from(users).where(eq(users.id, row.userId)).limit(1);
    if (!user?.isActive || /\.(test|example|invalid)$|@example\.(com|org|net)$/.test(user.email)) {
      await db.update(notifications).set({ status: "skipped", failureReason: "Not a deliverable address" }).where(eq(notifications.id, id));
      continue;
    }
    try {
      const { html, text } = renderEmail(row);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": row.id },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [user.email], subject: row.subject, html, text }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Email provider answered ${res.status}`);
      await db.update(notifications).set({ status: "sent", sentAt: new Date(), failureReason: null }).where(eq(notifications.id, id));
      sent++;
    } catch (err) {
      const final = row.attempts >= MAX_ATTEMPTS;
      await db
        .update(notifications)
        .set({ status: final ? "failed" : "queued", failedAt: final ? new Date() : null, failureReason: err instanceof Error ? err.message : "Unknown error" })
        .where(eq(notifications.id, id));
    }
  }
  return { due: due.length, sent };
}

"use server";

import crypto from "crypto";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, type Tx } from "@/db";
import { authTokens, customerProfiles, partnerMembers, policyAcceptances, users, type StaffRole } from "@/db/schema";
import { SIGNUP_POLICIES } from "@/content/legal";
import { destroyAllSessions, destroySession, hashPassword, requireUser, startSession, verifyPassword } from "@/lib/auth";
import { currentDocuments } from "@/server/services/legal";
import { flushEmails, notify } from "@/server/services/notifications";
import { clientIp, takeAttempt, TOO_MANY } from "@/server/services/rateLimit";
import { filled, invalid, passwordField, phoneField } from "./shared";
import { after } from "next/server";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const DONE: ActionResult = { ok: true, data: undefined };
const HOUR = 3600;

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  phone: phoneField,
  password: passwordField,
  acceptTerms: z.literal("on", "Please read and accept the terms and privacy policy"),
});

const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

async function issueToken(tx: Tx, input: { purpose: "password_reset" | "email_verify"; userId: string; hours: number }) {
  const token = crypto.randomBytes(32).toString("base64url");
  // Only the newest link works.
  await tx.delete(authTokens).where(and(eq(authTokens.userId, input.userId), eq(authTokens.purpose, input.purpose)));
  await tx.insert(authTokens).values({
    purpose: input.purpose,
    userId: input.userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + input.hours * 3_600_000),
  });
  return token;
}

/** Marks a link as used and returns it, or null if it is unknown, expired or already used. */
async function consumeToken(tx: Tx, token: string, purpose: "password_reset" | "email_verify" | "staff_invite") {
  const [row] = await tx
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(authTokens.tokenHash, hashToken(token)), eq(authTokens.purpose, purpose), isNull(authTokens.usedAt), gt(authTokens.expiresAt, new Date())))
    .returning();
  return row ?? null;
}

/** The link itself travels only by email, so the in-app copy points at the profile instead. */
async function sendVerification(tx: Tx, userId: string) {
  const token = await issueToken(tx, { purpose: "email_verify", userId, hours: 48 });
  await notify(tx, {
    userId,
    template: "account.verify_email",
    key: hashToken(token).slice(0, 16),
    subject: "Confirm your email address",
    body: "Confirm this address so booking messages reach you. The link works for 48 hours.",
    href: `/verify-email?token=${token}`,
    essential: true,
    emailOnly: true,
  });
}

export async function signUpCustomer(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = signupSchema.safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await takeAttempt(`signup:${await clientIp()}`, 10, HOUR))) return { ok: false, error: TOO_MANY };

  const { fullName, email, phone, password } = parsed.data;
  const passwordHash = await hashPassword(password);
  const documents = await currentDocuments(SIGNUP_POLICIES);

  const userId = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ fullName, email, phone, passwordHash, role: "customer" })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });
    if (!user) return null;
    await tx.insert(customerProfiles).values({ userId: user.id });
    await tx.insert(policyAcceptances).values({
      userId: user.id,
      context: "signup",
      documents,
      statement: "I have read and accept the terms and conditions and the privacy policy.",
    });
    await sendVerification(tx, user.id);
    return user.id;
  });
  if (!userId) return { ok: false, error: "An account with that email already exists.", fieldErrors: { email: "Already registered" } };

  await startSession(userId);
  after(() => flushEmails(5));
  return DONE;
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password").max(200),
});

// Compared against when the email is unknown, so both cases take the same time.
let dummyHash: Promise<string> | undefined;

export async function logIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(filled(formData));
  if (!parsed.success) return { ok: false, error: "Enter a valid email and password." };
  const { email, password } = parsed.data;

  const allowed = await Promise.all([takeAttempt(`login:${email}`, 8, 900), takeAttempt(`login-ip:${await clientIp()}`, 40, 900)]);
  if (allowed.includes(false)) return { ok: false, error: TOO_MANY };

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const valid = await verifyPassword(password, user?.passwordHash ?? (await (dummyHash ??= hashPassword(crypto.randomUUID()))));
  if (!user || !valid || !user.isActive) return { ok: false, error: "Invalid email or password." };

  await startSession(user.id);
  return DONE;
}

export async function logOut() {
  await destroySession();
  redirect("/");
}

export async function logOutEverywhereAction() {
  const user = await requireUser();
  await destroyAllSessions(user.id);
  await destroySession();
  redirect("/login");
}

/** Says the same thing whether or not the address has an account. */
export async function requestPasswordResetAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!parsed.success) return { ok: false, error: "Enter a valid email." };
  const allowed = await Promise.all([takeAttempt(`reset:${parsed.data}`, 3, HOUR), takeAttempt(`reset-ip:${await clientIp()}`, 15, HOUR)]);
  if (allowed.includes(false)) return { ok: false, error: TOO_MANY };

  after(async () => {
    const [user] = await db.select({ id: users.id, isActive: users.isActive }).from(users).where(eq(users.email, parsed.data)).limit(1);
    if (!user?.isActive) return;
    await db.transaction(async (tx) => {
      const token = await issueToken(tx, { purpose: "password_reset", userId: user.id, hours: 1 });
      await notify(tx, {
        userId: user.id,
        template: "account.password_reset",
        key: hashToken(token).slice(0, 16),
        subject: "Reset your password",
        body: "Use this link within an hour to choose a new password. If you didn’t ask for it, ignore this email and your password stays the same.",
        href: `/reset-password?token=${token}`,
        essential: true,
        emailOnly: true,
      });
    });
    await flushEmails(5);
  });
  return DONE;
}

export async function resetPasswordAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = z.object({ token: z.string().min(20).max(100), password: passwordField }).safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await takeAttempt(`reset-use:${await clientIp()}`, 10, HOUR))) return { ok: false, error: TOO_MANY };
  const passwordHash = await hashPassword(parsed.data.password);

  const ok = await db.transaction(async (tx) => {
    const token = await consumeToken(tx, parsed.data.token, "password_reset");
    if (!token?.userId) return false;
    // Following the emailed link also proves the address is theirs.
    await tx.update(users).set({ passwordHash, emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, token.userId));
    await notifyPasswordChanged(tx, token.userId);
    return token.userId;
  });
  if (!ok) return { ok: false, error: "This link has expired or was already used. Ask for a new one." };
  await destroyAllSessions(ok);
  after(() => flushEmails(5));
  return DONE;
}

async function notifyPasswordChanged(tx: Tx, userId: string) {
  await notify(tx, {
    userId,
    template: "account.password_changed",
    key: String(Date.now()),
    subject: "Your password was changed",
    body: "All devices were signed out. If this wasn’t you, reset your password now and contact support.",
    href: "/forgot-password",
    essential: true,
  });
}

export async function changePasswordAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = z.object({ currentPassword: z.string().min(1, "Enter your current password"), password: passwordField }).safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await takeAttempt(`change-password:${user.id}`, 5, 900))) return { ok: false, error: TOO_MANY };

  const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id)).limit(1);
  if (!(await verifyPassword(parsed.data.currentPassword, row.hash))) {
    return { ok: false, error: "Your current password isn’t right.", fieldErrors: { currentPassword: "Not right" } };
  }
  const passwordHash = await hashPassword(parsed.data.password);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, user.id));
    await notifyPasswordChanged(tx, user.id);
  });
  await destroyAllSessions(user.id);
  await startSession(user.id);
  after(() => flushEmails(5));
  return DONE;
}

export async function verifyEmailAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const token = String(formData.get("token") ?? "");
  const ok = await db.transaction(async (tx) => {
    const row = await consumeToken(tx, token, "email_verify");
    if (!row?.userId) return false;
    await tx.update(users).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, row.userId));
    return true;
  });
  return ok ? DONE : { ok: false, error: "This link has expired or was already used. You can send a new one from your profile." };
}

export async function resendVerificationAction(): Promise<ActionResult> {
  const user = await requireUser();
  if (!(await takeAttempt(`verify:${user.id}`, 3, HOUR))) return { ok: false, error: TOO_MANY };
  await db.transaction((tx) => sendVerification(tx, user.id));
  after(() => flushEmails(5));
  return DONE;
}

/** Joins a rental business from the owner's invite link. Creates a new staff account. */
export async function acceptInviteAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = z
    .object({ token: z.string().min(20).max(100), fullName: z.string().trim().min(2, "Enter your full name"), phone: phoneField, password: passwordField })
    .safeParse(filled(formData));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await takeAttempt(`invite:${await clientIp()}`, 10, HOUR))) return { ok: false, error: TOO_MANY };
  const passwordHash = await hashPassword(parsed.data.password);

  const result = await db.transaction(async (tx) => {
    const row = await consumeToken(tx, parsed.data.token, "staff_invite");
    if (!row) return "expired" as const;
    const [user] = await tx
      .insert(users)
      .values({ email: row.payload.email, fullName: parsed.data.fullName, phone: parsed.data.phone, passwordHash, role: "partner_staff" })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });
    if (!user) return "taken" as const;
    await tx.insert(partnerMembers).values({ partnerId: row.payload.partnerId, userId: user.id, staffRole: row.payload.role as StaffRole });
    return { userId: user.id };
  });
  if (result === "expired") return { ok: false, error: "This invite has expired or was already used. Ask for a new one." };
  if (result === "taken") return { ok: false, error: "That email already has a GOibex account. Ask the owner to invite a different address." };
  await startSession(result.userId);
  return DONE;
}

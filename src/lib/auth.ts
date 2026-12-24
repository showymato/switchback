import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "@/db";
import { sessions, users, type User } from "@/db/schema";

const SESSION_COOKIE = "switchback_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export type SessionUser = Pick<User, "id" | "email" | "fullName" | "role" | "isActive">;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

function tokenHash(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string, meta: { userAgent?: string; ipAddress?: string }) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId,
    tokenHash: tokenHash(token),
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
    expiresAt,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash(token)));
  }
  cookieStore.delete(SESSION_COOKIE);
}

/** Ends every session of a user, e.g. after a password change. */
export async function destroyAllSessions(userId: string) {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

/** Signs the current visitor in, recording the device for their security page. */
export async function startSession(userId: string) {
  const list = await headers();
  await createSession(userId, {
    userAgent: list.get("user-agent")?.slice(0, 300),
    ipAddress: list.get("x-forwarded-for")?.split(",")[0]?.trim(),
  });
}

// Cached per-request: every call within one render pass reuses the same DB round trip.
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const hash = tokenHash(token);
  const rows = await db
    .select({
      sessionExpiresAt: sessions.expiresAt,
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      role: users.role,
      isActive: users.isActive,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.tokenHash, hash))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (row.sessionExpiresAt < new Date()) return null;
  if (!row.isActive) return null;

  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    role: row.role,
    isActive: row.isActive,
  };
});

/** Where each role's own dashboard lives. */
function homeFor(role: SessionUser["role"]) {
  if (role === "customer") return "/account";
  return role.startsWith("partner") ? "/partner/dashboard" : "/admin/dashboard";
}

/**
 * Signed-in user, or a redirect to /login. The proxy only checks that a session cookie
 * exists, so expired or revoked sessions reach this point and must not crash the page.
 * Call outside try/catch: redirect() works by throwing.
 */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    const path = (await headers()).get("x-current-path");
    redirect(path ? `/login?next=${encodeURIComponent(path)}` : "/login");
  }
  return user;
}

/** Signed-in user with one of `roles`; anyone else is sent to their own dashboard. */
export async function requireRole(...roles: SessionUser["role"][]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}

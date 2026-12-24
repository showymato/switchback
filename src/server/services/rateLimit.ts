import crypto from "crypto";
import { headers } from "next/headers";
import { lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

/** Counts one attempt. Returns false once `limit` attempts were made within the window. */
export async function takeAttempt(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const hashed = crypto.createHash("sha256").update(key).digest("hex");
  const resetAt = new Date(Date.now() + windowSeconds * 1000);
  // One statement, so simultaneous requests cannot both read an old count.
  const [row] = await db
    .insert(rateLimits)
    .values({ key: hashed, count: 1, resetAt })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} < now() then excluded.reset_at else ${rateLimits.resetAt} end`,
      },
    })
    .returning({ count: rateLimits.count });
  return row.count <= limit;
}

export async function clientIp(): Promise<string> {
  const list = await headers();
  return list.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";

export async function purgeRateLimits() {
  await db.delete(rateLimits).where(lt(rateLimits.resetAt, new Date()));
}

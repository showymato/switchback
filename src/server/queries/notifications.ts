import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";

const inApp = (userId: string) => and(eq(notifications.userId, userId), eq(notifications.channel, "in_app"));

export async function countUnread(userId: string) {
  const [row] = await db.select({ n: count() }).from(notifications).where(and(inApp(userId), isNull(notifications.readAt)));
  return row.n;
}

export async function listNotifications(userId: string) {
  return db.select().from(notifications).where(inApp(userId)).orderBy(desc(notifications.createdAt)).limit(50);
}

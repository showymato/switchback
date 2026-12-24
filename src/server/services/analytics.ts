import { after } from "next/server";
import { gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { analyticsEvents } from "@/db/schema";

export const FUNNEL = [
  { name: "search", label: "Searches" },
  { name: "vehicle_view", label: "Vehicle pages opened" },
  { name: "booking_started", label: "Bookings started" },
  { name: "booking_paid", label: "Bookings paid" },
] as const;
type EventName = (typeof FUNNEL)[number]["name"];

/** Counts that something happened, never who did it. Runs after the response and can't fail it. */
export function track(name: EventName, detail: { town?: string | null; category?: string | null } = {}) {
  after(async () => {
    try {
      await db.insert(analyticsEvents).values({ name, town: detail.town ?? null, category: detail.category ?? null });
    } catch (err) {
      console.error("[analytics]", err);
    }
  });
}

export async function getFunnel(days = 30) {
  const rows = await db
    .select({ name: analyticsEvents.name, count: sql<number>`count(*)::int` })
    .from(analyticsEvents)
    .where(gte(analyticsEvents.createdAt, new Date(Date.now() - days * 86_400_000)))
    .groupBy(analyticsEvents.name);
  return FUNNEL.map((step) => ({ ...step, count: rows.find((r) => r.name === step.name)?.count ?? 0 }));
}

import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bookings, privateFiles, supportCases, supportMessages, users, vehicles } from "@/db/schema";
import { isUuid } from "@/lib/ids";

export async function listCasesFor(userId: string) {
  return db.select().from(supportCases).where(eq(supportCases.createdByUserId, userId)).orderBy(desc(supportCases.updatedAt));
}

/** One case with its messages. Without `asAdmin`, only the owner sees it and internal notes are left out. */
export async function getCase(caseId: string, viewer: { userId: string; asAdmin?: boolean }) {
  if (!isUuid(caseId)) return null;
  const [row] = await db
    .select({ case: supportCases, reference: bookings.reference, ownerName: users.fullName, ownerEmail: users.email, ownerRole: users.role })
    .from(supportCases)
    .innerJoin(users, eq(supportCases.createdByUserId, users.id))
    .leftJoin(bookings, eq(supportCases.bookingId, bookings.id))
    .where(eq(supportCases.id, caseId))
    .limit(1);
  if (!row || (!viewer.asAdmin && row.case.createdByUserId !== viewer.userId)) return null;
  const messages = await db
    .select({ message: supportMessages, authorName: users.fullName, authorRole: users.role })
    .from(supportMessages)
    .leftJoin(users, eq(supportMessages.authorUserId, users.id))
    .where(and(eq(supportMessages.supportCaseId, caseId), viewer.asAdmin ? undefined : eq(supportMessages.isInternal, false)))
    .orderBy(asc(supportMessages.createdAt));
  const fileIds = messages.flatMap((m) => m.message.attachmentFileKeys);
  const files = fileIds.length ? await db.select({ id: privateFiles.id, name: privateFiles.originalName }).from(privateFiles).where(inArray(privateFiles.id, fileIds)) : [];
  return { ...row, messages, files };
}

export async function bookingOptionsForCustomer(userId: string) {
  const rows = await db
    .select({ id: bookings.id, reference: bookings.reference, make: vehicles.make, model: vehicles.model })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .where(eq(bookings.customerUserId, userId))
    .orderBy(desc(bookings.createdAt))
    .limit(30);
  return rows.map((r) => ({ value: r.id, label: `${r.reference}: ${r.make} ${r.model}` }));
}

export async function bookingOptionsForPartner(partnerId: string) {
  const rows = await db
    .select({ id: bookings.id, reference: bookings.reference, make: vehicles.make, model: vehicles.model })
    .from(bookings)
    .innerJoin(vehicles, eq(bookings.vehicleId, vehicles.id))
    .where(eq(vehicles.partnerId, partnerId))
    .orderBy(desc(bookings.createdAt))
    .limit(30);
  return rows.map((r) => ({ value: r.id, label: `${r.reference}: ${r.make} ${r.model}` }));
}

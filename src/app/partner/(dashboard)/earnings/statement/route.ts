import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { partnerLedgerEntries } from "@/db/schema";
import { todayIst } from "@/lib/dates";
import { formatDateTimeIst, titleCase } from "@/lib/format";
import { requirePartnerPage } from "@/server/partnerAccess";

/** Quotes every cell, and defuses text a spreadsheet would otherwise run as a formula. */
const cell = (value: string) => `"${(/^[=+@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

export async function GET() {
  const { partner } = await requirePartnerPage("finance");
  const entries = await db.select().from(partnerLedgerEntries).where(eq(partnerLedgerEntries.partnerId, partner.id)).orderBy(asc(partnerLedgerEntries.createdAt));
  let balance = 0;
  const lines = entries.map((e) => {
    balance += e.amountPaise;
    return [cell(formatDateTimeIst(e.createdAt)), cell(titleCase(e.type)), cell(e.description), (e.amountPaise / 100).toFixed(2), (balance / 100).toFixed(2)].join(",");
  });
  // The BOM makes Excel read the rupee sign and names as UTF-8.
  const csv = "\uFEFF" + ["Date (IST),Type,Description,Amount (INR),Balance (INR)", ...lines].join("\r\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="goibex-statement-${todayIst()}.csv"`, "Cache-Control": "private, no-store" },
  });
}

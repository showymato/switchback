import { sql } from "drizzle-orm";
import { integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { bookings } from "./bookings";
import { partners } from "./partners";

/**
 * Every version of every policy. A published version is never edited: a change is a new
 * version, so what a customer accepted can always be read back word for word.
 */
export const legalDocuments = pgTable(
  "legal_documents",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    slug: text("slug").notNull(),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    contentHash: text("content_hash").notNull(),
    status: text("status").$type<"draft" | "approved" | "superseded">().notNull().default("draft"),
    changeNote: text("change_note"),
    /** Who carried out the legal review, as entered by the approving admin. */
    reviewedBy: text("reviewed_by"),
    approvedByUserId: uuid("approved_by_user_id").references(() => users.id),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    createdByUserId: uuid("created_by_user_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("legal_documents_slug_version").on(t.slug, t.version)]
);

export interface AcceptedDocument {
  slug: string;
  version: number;
  hash: string;
  status: "draft" | "approved";
}

/** Append-only record of what someone agreed to, and when. */
export const policyAcceptances = pgTable("policy_acceptances", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "restrict" }),
  bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "restrict" }),
  partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "restrict" }),
  context: text("context").$type<"signup" | "checkout" | "partner_application">().notNull(),
  documents: jsonb("documents").$type<AcceptedDocument[]>().notNull(),
  statement: text("statement").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./auth";
import { bookings } from "./bookings";
import { partners } from "./partners";
import { vehicles } from "./vehicles";

/**
 * Private uploads: verification documents, inspection photos and evidence. Served only
 * through /api/files/[id], which checks who is asking. Listing photos live in
 * vehicle_images instead, so a private photo can never become a public one.
 */
export const privateFiles = pgTable(
  "private_files",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    storageKey: text("storage_key").notNull().unique(),
    purpose: text("purpose").$type<"partner_document" | "vehicle_document" | "inspection" | "support">().notNull(),
    contentType: text("content_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    originalName: text("original_name").notNull(),
    uploadedByUserId: uuid("uploaded_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_private_files_booking").on(t.bookingId)]
);

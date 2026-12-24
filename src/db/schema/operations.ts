import { sql } from "drizzle-orm";
import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { ChargeCategory } from "../../lib/deposit";
import { chargeReviewStatusEnum, inspectionTypeEnum } from "./enums";
import { bookings } from "./bookings";
import { users } from "./auth";

export const inspections = pgTable("inspections", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  type: inspectionTypeEnum("type").notNull(),
  performedByUserId: uuid("performed_by_user_id").references(() => users.id),
  odometerReading: integer("odometer_reading"),
  fuelOrChargeLevelPercent: integer("fuel_or_charge_level_percent"),
  conditionNotes: text("condition_notes"),
  photoFileKeys: jsonb("photo_file_keys").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  accessoriesChecklist: jsonb("accessories_checklist")
    .$type<Record<string, boolean>>()
    .notNull()
    .default(sql`'{}'::jsonb`),
  customerComment: text("customer_comment"),
  customerAcknowledgedAt: timestamp("customer_acknowledged_at", { withTimezone: true }),
  performedAt: timestamp("performed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const additionalCharges = pgTable("additional_charges", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  raisedByUserId: uuid("raised_by_user_id").references(() => users.id),
  category: text("category").$type<ChargeCategory>().notNull().default("other"),
  reason: text("reason").notNull(),
  amountPaise: integer("amount_paise").notNull(),
  evidenceFileKeys: jsonb("evidence_file_keys").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  reviewStatus: chargeReviewStatusEnum("review_status").notNull().default("alleged"),
  /** What the customer said when accepting or disputing. */
  customerNote: text("customer_note"),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  /** Final amount taken from the deposit. Null until the customer accepts or an admin decides. */
  approvedAmountPaise: integer("approved_amount_paise"),
  reviewedByUserId: uuid("reviewed_by_user_id").references(() => users.id),
  resolutionNotes: text("resolution_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One row per paid booking. `status` is derived by reconcileDeposit() and never set by hand. */
export const securityDeposits = pgTable("security_deposits", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  bookingId: uuid("booking_id")
    .notNull()
    .unique()
    .references(() => bookings.id, { onDelete: "restrict" }),
  amountPaise: integer("amount_paise").notNull(),
  status: text("status").$type<DepositStatus>().notNull().default("held"),
  collectedAt: timestamp("collected_at", { withTimezone: true }).notNull().defaultNow(),
  settledAt: timestamp("settled_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DepositStatus =
  | "held"
  | "return_inspection"
  | "deduction_proposed"
  | "disputed"
  | "refund_processing"
  | "refund_failed"
  | "partially_refunded"
  | "refunded"
  | "fully_deducted";

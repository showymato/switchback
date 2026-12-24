ALTER TYPE "public"."booking_status" ADD VALUE 'no_show';--> statement-breakpoint
ALTER TYPE "public"."ledger_entry_type" ADD VALUE 'deduction_credit';--> statement-breakpoint
ALTER TYPE "public"."partner_status" ADD VALUE 'changes_required';--> statement-breakpoint
ALTER TYPE "public"."payment_event_type" ADD VALUE 'refund_failed';--> statement-breakpoint
ALTER TYPE "public"."refund_status" ADD VALUE 'failed';--> statement-breakpoint
ALTER TYPE "public"."support_category" ADD VALUE 'deposit_issue';--> statement-breakpoint
ALTER TYPE "public"."support_category" ADD VALUE 'pickup_issue';--> statement-breakpoint
ALTER TYPE "public"."support_category" ADD VALUE 'cancellation';--> statement-breakpoint
ALTER TYPE "public"."support_category" ADD VALUE 'document_verification';--> statement-breakpoint
ALTER TYPE "public"."support_category" ADD VALUE 'privacy_request';--> statement-breakpoint
ALTER TYPE "public"."support_status" ADD VALUE 'waiting_on_partner';--> statement-breakpoint
ALTER TYPE "public"."support_status" ADD VALUE 'escalated';--> statement-breakpoint
ALTER TYPE "public"."vehicle_status" ADD VALUE 'archived';--> statement-breakpoint
CREATE TABLE "auth_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"purpose" text NOT NULL,
	"user_id" uuid,
	"token_hash" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "security_deposits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"amount_paise" integer NOT NULL,
	"status" text DEFAULT 'held' NOT NULL,
	"collected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "security_deposits_booking_id_unique" UNIQUE("booking_id")
);
--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"town" text,
	"category" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "location_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"town" text NOT NULL,
	"kind" text DEFAULT 'notify' NOT NULL,
	"name" text,
	"email" text NOT NULL,
	"phone" text,
	"category" text,
	"starts_on" text,
	"ends_on" text,
	"message" text,
	"consent_text" text NOT NULL,
	"consented_at" timestamp with time zone DEFAULT now() NOT NULL,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "legal_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"version" integer NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"content_hash" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"change_note" text,
	"reviewed_by" text,
	"approved_by_user_id" uuid,
	"approved_at" timestamp with time zone,
	"effective_at" timestamp with time zone,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "legal_documents_slug_version" UNIQUE("slug","version")
);
--> statement-breakpoint
CREATE TABLE "policy_acceptances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"booking_id" uuid,
	"partner_id" uuid,
	"context" text NOT NULL,
	"documents" jsonb NOT NULL,
	"statement" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "private_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"storage_key" text NOT NULL,
	"purpose" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"original_name" text NOT NULL,
	"uploaded_by_user_id" uuid NOT NULL,
	"partner_id" uuid,
	"vehicle_id" uuid,
	"booking_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "private_files_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
ALTER TABLE "partner_members" ADD COLUMN "staff_role" text DEFAULT 'counter' NOT NULL;--> statement-breakpoint
ALTER TABLE "partners" ADD COLUMN "is_demo" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pickup_locations" ADD COLUMN "pickup_instructions" text;--> statement-breakpoint
ALTER TABLE "availability_blocks" ADD COLUMN "kind" text DEFAULT 'maintenance' NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicle_images" ADD COLUMN "thumb_key" text;--> statement-breakpoint
ALTER TABLE "vehicle_images" ADD COLUMN "width" integer;--> statement-breakpoint
ALTER TABLE "vehicle_images" ADD COLUMN "height" integer;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "min_driver_age" integer;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "min_licence_years" integer;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "fuel_policy" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "late_fee_per_hour_paise" integer;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "usage_restrictions" text;--> statement-breakpoint
ALTER TABLE "vehicles" ADD COLUMN "luggage" text;--> statement-breakpoint
ALTER TABLE "booking_price_snapshots" ADD COLUMN "rental_terms" jsonb;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "delivery_address" text;--> statement-breakpoint
ALTER TABLE "partner_payouts" ADD COLUMN "reference" text;--> statement-breakpoint
ALTER TABLE "partner_payouts" ADD COLUMN "created_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "review_status" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "review_note" text;--> statement-breakpoint
ALTER TABLE "refunds" ADD COLUMN "kind" text DEFAULT 'cancellation' NOT NULL;--> statement-breakpoint
ALTER TABLE "refunds" ADD COLUMN "failure_reason" text;--> statement-breakpoint
ALTER TABLE "refunds" ADD COLUMN "attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "refunds" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "additional_charges" ADD COLUMN "category" text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE "additional_charges" ADD COLUMN "customer_note" text;--> statement-breakpoint
ALTER TABLE "additional_charges" ADD COLUMN "responded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "additional_charges" ADD COLUMN "approved_amount_paise" integer;--> statement-breakpoint
ALTER TABLE "additional_charges" ADD COLUMN "reviewed_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "inspections" ADD COLUMN "customer_comment" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "aspects" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "partner_response" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "partner_responded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "reported_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "report_reason" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "moderation_note" text;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "dedupe_key" text;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "body" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "href" text;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "status" text DEFAULT 'queued' NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "read_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "security_deposits" ADD CONSTRAINT "security_deposits_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_approved_by_user_id_users_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_documents" ADD CONSTRAINT "legal_documents_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_files" ADD CONSTRAINT "private_files_uploaded_by_user_id_users_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_files" ADD CONSTRAINT "private_files_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_files" ADD CONSTRAINT "private_files_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_files" ADD CONSTRAINT "private_files_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_private_files_booking" ON "private_files" USING btree ("booking_id");--> statement-breakpoint
ALTER TABLE "partner_payouts" ADD CONSTRAINT "partner_payouts_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "additional_charges" ADD CONSTRAINT "additional_charges_reviewed_by_user_id_users_id_fk" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_dedupe_key_unique" UNIQUE("dedupe_key");--> statement-breakpoint
ALTER TABLE "security_deposits" ADD CONSTRAINT "security_deposits_status_valid" CHECK ("status" IN ('held','return_inspection','deduction_proposed','disputed','refund_processing','refund_failed','partially_refunded','refunded','fully_deducted'));--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_kind_valid" CHECK ("kind" IN ('cancellation','deposit','dispute','payment_mismatch'));--> statement-breakpoint
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_amount_positive" CHECK ("amount_paise" > 0) NOT VALID;--> statement-breakpoint
ALTER TABLE "additional_charges" ADD CONSTRAINT "additional_charges_approved_valid" CHECK ("approved_amount_paise" IS NULL OR ("approved_amount_paise" >= 0 AND "approved_amount_paise" <= "amount_paise"));--> statement-breakpoint
ALTER TABLE "partner_members" ADD CONSTRAINT "partner_members_role_valid" CHECK ("staff_role" IN ('manager','counter','finance'));--> statement-breakpoint
ALTER TABLE "availability_blocks" ADD CONSTRAINT "availability_blocks_kind_valid" CHECK ("kind" IN ('maintenance','offline_booking','other'));--> statement-breakpoint
-- One approved text per policy at a time.
CREATE UNIQUE INDEX "legal_documents_one_approved" ON "legal_documents" ("slug") WHERE "status" = 'approved';--> statement-breakpoint
CREATE INDEX "idx_policy_acceptances_booking" ON "policy_acceptances" ("booking_id");--> statement-breakpoint
CREATE INDEX "idx_notifications_queue" ON "notifications" ("next_attempt_at") WHERE "status" = 'queued';--> statement-breakpoint
CREATE INDEX "idx_notifications_user" ON "notifications" ("user_id", "created_at");--> statement-breakpoint
CREATE INDEX "idx_refunds_booking" ON "refunds" ("booking_id");--> statement-breakpoint
CREATE INDEX "idx_payments_booking" ON "payments" ("booking_id");--> statement-breakpoint
CREATE INDEX "idx_analytics_events_day" ON "analytics_events" ("name", "created_at");--> statement-breakpoint
-- The seed script's businesses all use this reserved, undeliverable domain.
UPDATE "partners" SET "is_demo" = true WHERE "contact_email" LIKE '%@switchback.test';--> statement-breakpoint
-- Rows written before emails were queued were never meant to be sent.
UPDATE "notifications" SET "status" = 'skipped';--> statement-breakpoint
-- Bookings paid before deposits were tracked and not finished yet.
INSERT INTO "security_deposits" ("booking_id", "amount_paise", "collected_at")
SELECT DISTINCT ON (b."id") b."id", s."deposit_paise", p."updated_at"
FROM "bookings" b
JOIN "payments" p ON p."booking_id" = b."id" AND p."status" = 'captured'
JOIN "booking_price_snapshots" s ON s."booking_id" = b."id"
WHERE s."deposit_paise" > 0 AND b."status" IN ('confirmed','pickup_in_progress','active','return_in_progress','disputed')
ORDER BY b."id", p."updated_at"
ON CONFLICT ("booking_id") DO NOTHING;
--> statement-breakpoint
-- The seeded demo businesses use the reserved .test domain. Undo: UPDATE partners SET is_demo = false.
UPDATE "partners" SET "is_demo" = true WHERE "owner_user_id" IN (SELECT "id" FROM "users" WHERE "email" LIKE '%@switchback.test');

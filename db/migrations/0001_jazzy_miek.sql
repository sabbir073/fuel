CREATE TYPE "public"."card_request_kind" AS ENUM('restore', 'replacement');--> statement-breakpoint
CREATE TYPE "public"."card_request_status" AS ENUM('pending', 'approved', 'rejected', 'fulfilled');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "card_requests" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"user_id" text NOT NULL,
	"old_card_id" text,
	"kind" "card_request_kind" NOT NULL,
	"reason" text,
	"status" "card_request_status" DEFAULT 'pending' NOT NULL,
	"decision_note" text,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"new_card_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "card_requests" ADD CONSTRAINT "card_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "card_requests" ADD CONSTRAINT "card_requests_old_card_id_fuel_cards_id_fk" FOREIGN KEY ("old_card_id") REFERENCES "public"."fuel_cards"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "card_requests" ADD CONSTRAINT "card_requests_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "card_requests" ADD CONSTRAINT "card_requests_new_card_id_fuel_cards_id_fk" FOREIGN KEY ("new_card_id") REFERENCES "public"."fuel_cards"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "card_requests_user_idx" ON "card_requests" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "card_requests_status_idx" ON "card_requests" USING btree ("status");
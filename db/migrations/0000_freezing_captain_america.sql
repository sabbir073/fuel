CREATE TYPE "public"."anomaly_status" AS ENUM('open', 'in_review', 'dismissed', 'actioned');--> statement-breakpoint
CREATE TYPE "public"."anomaly_subject_type" AS ENUM('user', 'pump', 'tanker');--> statement-breakpoint
CREATE TYPE "public"."card_order_kind" AS ENUM('printed', 'nfc', 'nfc_express', 'replacement');--> statement-breakpoint
CREATE TYPE "public"."card_order_status" AS ENUM('pending_payment', 'paid', 'in_production', 'ready_pickup', 'shipped', 'delivered', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."card_state" AS ENUM('active', 'frozen', 'revoked_user', 'revoked_system', 'expired');--> statement-breakpoint
CREATE TYPE "public"."complaint_status" AS ENUM('open', 'in_progress', 'resolved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."dispatch_status" AS ENUM('loading', 'in_transit', 'discharging', 'discharged', 'closed', 'alerted');--> statement-breakpoint
CREATE TYPE "public"."entry_method" AS ENUM('nfc', 'qr', 'manual');--> statement-breakpoint
CREATE TYPE "public"."fuel_type" AS ENUM('petrol', 'octane', 'diesel', 'cng', 'kerosene');--> statement-breakpoint
CREATE TYPE "public"."id_basis" AS ENUM('nid', 'birth_cert');--> statement-breakpoint
CREATE TYPE "public"."issuance_terminal_status" AS ENUM('active', 'offline', 'decommissioned');--> statement-breakpoint
CREATE TYPE "public"."office_kind" AS ENUM('bpc_hq', 'depot', 'dc', 'uno', 'uao', 'ufo', 'brta', 'nid', 'issuance_terminal');--> statement-breakpoint
CREATE TYPE "public"."pump_status" AS ENUM('active', 'suspended', 'pending');--> statement-breakpoint
CREATE TYPE "public"."purpose_kind" AS ENUM('irrigation', 'fishing', 'generator', 'household_cooking');--> statement-breakpoint
CREATE TYPE "public"."purpose_status" AS ENUM('pending', 'approved', 'rejected', 'expired');--> statement-breakpoint
CREATE TYPE "public"."quota_status" AS ENUM('within', 'exceeded');--> statement-breakpoint
CREATE TYPE "public"."recon_status" AS ENUM('ok', 'flagged', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."sale_status" AS ENUM('recorded', 'provisional', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."sanction_kind" AS ENUM('warn', 'quota_revoke', 'card_suspend', 'user_disable', 'pump_suspend', 'ban');--> statement-breakpoint
CREATE TYPE "public"."scope_type" AS ENUM('national', 'regional', 'district', 'upazila', 'pump', 'depot', 'entity');--> statement-breakpoint
CREATE TYPE "public"."tanker_status" AS ENUM('idle', 'loading', 'in_transit', 'discharging');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."vehicle_status" AS ENUM('active', 'transferred', 'scrapped');--> statement-breakpoint
CREATE TYPE "public"."vehicle_type" AS ENUM('motorcycle', 'private_car', 'cng_rickshaw', 'lcv', 'bus', 'truck', 'tractor');--> statement-breakpoint
CREATE TYPE "public"."wallet_event_kind" AS ENUM('topup', 'topup_seed', 'sale_debit', 'subsidy_credit', 'fee_debit', 'refund', 'adjustment');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "accounts" (
	"user_id" text NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"provider_account_id" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text,
	CONSTRAINT "accounts_provider_provider_account_id_pk" PRIMARY KEY("provider","provider_account_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sessions" (
	"session_token" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "verification_tokens" (
	"identifier" text NOT NULL,
	"token" text NOT NULL,
	"expires" timestamp with time zone NOT NULL,
	CONSTRAINT "verification_tokens_identifier_token_pk" PRIMARY KEY("identifier","token")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "issuance_terminals" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"office_id" text NOT NULL,
	"hsm_id" text,
	"status" "issuance_terminal_status" DEFAULT 'active' NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "offices" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"kind" "office_kind" NOT NULL,
	"name" text NOT NULL,
	"district" text,
	"upazila" text,
	"geo_lat" double precision,
	"geo_lng" double precision,
	"head_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"name" text,
	"email" text,
	"email_verified" timestamp with time zone,
	"image" text,
	"phone" text,
	"nid_hash" text,
	"birth_cert_hash" text,
	"id_basis" "id_basis" DEFAULT 'nid',
	"password_hash" text,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"household_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_phone_unique" UNIQUE("phone")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "permissions" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"code" text NOT NULL,
	"resource" text NOT NULL,
	"action" text NOT NULL,
	"description" text,
	CONSTRAINT "permissions_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "role_permissions" (
	"role_id" text NOT NULL,
	"permission_id" text NOT NULL,
	"conditions_json" jsonb,
	CONSTRAINT "role_permissions_role_id_permission_id_pk" PRIMARY KEY("role_id","permission_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "roles" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"scope_type" "scope_type" DEFAULT 'national' NOT NULL,
	"parent_role_id" text,
	"description" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roles_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "user_roles" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"user_id" text NOT NULL,
	"role_id" text NOT NULL,
	"scope_district" text,
	"scope_upazila" text,
	"scope_pump_id" text,
	"scope_depot_id" text,
	"granted_by" text,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "purposes" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"user_id" text NOT NULL,
	"kind" "purpose_kind" NOT NULL,
	"ref_doc_url" text,
	"geo_lat" double precision,
	"geo_lng" double precision,
	"metadata" jsonb,
	"approved_by_officer_id" text,
	"approved_at" timestamp with time zone,
	"rejection_reason" text,
	"allowance_l" integer DEFAULT 0 NOT NULL,
	"valid_from" timestamp with time zone,
	"valid_to" timestamp with time zone,
	"status" "purpose_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "vehicles" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"brta_reg_no" text NOT NULL,
	"plate" text NOT NULL,
	"owner_user_id" text NOT NULL,
	"type" "vehicle_type" NOT NULL,
	"engine_cc" integer,
	"status" "vehicle_status" DEFAULT 'active' NOT NULL,
	"allowance_l" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicles_brta_reg_no_unique" UNIQUE("brta_reg_no")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "card_orders" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"user_id" text NOT NULL,
	"card_id" text,
	"kind" "card_order_kind" NOT NULL,
	"fee_taka" integer NOT NULL,
	"fulfillment_office_id" text,
	"courier_partner" text,
	"tracking_id" text,
	"status" "card_order_status" DEFAULT 'pending_payment' NOT NULL,
	"metadata" jsonb,
	"ordered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"fulfilled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fuel_cards" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"card_id_8" text NOT NULL,
	"user_id" text NOT NULL,
	"has_nfc" boolean DEFAULT false NOT NULL,
	"has_printed" boolean DEFAULT false NOT NULL,
	"nfc_chip_uid" text,
	"nfc_signed_payload" text,
	"issuer_key_id" text,
	"state" "card_state" DEFAULT 'active' NOT NULL,
	"state_reason" text,
	"state_changed_at" timestamp with time zone DEFAULT now(),
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revoked_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fuel_cards_card_id_8_unique" UNIQUE("card_id_8")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "revocation_list" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"fuel_card_id" text NOT NULL,
	"revoked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reason" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quota_states" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"card_id" text NOT NULL,
	"period" text DEFAULT 'monthly' NOT NULL,
	"allowance_l_total" integer NOT NULL,
	"used_l" double precision DEFAULT 0 NOT NULL,
	"exceeded_l" double precision DEFAULT 0 NOT NULL,
	"period_start" timestamp with time zone NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallet_events" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"wallet_id" text NOT NULL,
	"delta_taka" double precision NOT NULL,
	"kind" "wallet_event_kind" NOT NULL,
	"ref_id" text,
	"ref_type" text,
	"metadata" jsonb,
	"prev_hash" text,
	"signature" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "wallets" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"user_id" text NOT NULL,
	"balance_taka" double precision DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wallets_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "depot_dispatches" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"depot_id" text NOT NULL,
	"tanker_id" text NOT NULL,
	"pump_id" text NOT NULL,
	"fuel_type" "fuel_type" NOT NULL,
	"volume_l" integer NOT NULL,
	"arc_code" text NOT NULL,
	"dispatched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expected_arrival_at" timestamp with time zone,
	"status" "dispatch_status" DEFAULT 'loading' NOT NULL,
	CONSTRAINT "depot_dispatches_arc_code_unique" UNIQUE("arc_code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "depots" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"bpc_code" text NOT NULL,
	"name" text NOT NULL,
	"district" text NOT NULL,
	"geo_lat" double precision,
	"geo_lng" double precision,
	"manager_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "depots_bpc_code_unique" UNIQUE("bpc_code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pump_receipts" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"dispatch_id" text NOT NULL,
	"pump_id" text NOT NULL,
	"received_volume_l" integer NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"photo_pre_url" text,
	"photo_post_url" text,
	"signed_by_user_id" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pumps" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"bpc_code" text NOT NULL,
	"name" text NOT NULL,
	"owner_user_id" text,
	"district" text NOT NULL,
	"upazila" text NOT NULL,
	"geo_lat" double precision,
	"geo_lng" double precision,
	"tablet_device_id" text,
	"status" "pump_status" DEFAULT 'active' NOT NULL,
	"compliance_score" integer DEFAULT 100 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pumps_bpc_code_unique" UNIQUE("bpc_code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tanker_gps_pings" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"tanker_id" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"speed" double precision,
	"heading" double precision,
	"captured_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tankers" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"plate" text NOT NULL,
	"capacity_l" integer NOT NULL,
	"gps_device_id" text,
	"current_assignment_id" text,
	"status" "tanker_status" DEFAULT 'idle' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tankers_plate_unique" UNIQUE("plate"),
	CONSTRAINT "tankers_gps_device_id_unique" UNIQUE("gps_device_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "jerry_can_sale_evidence" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"sale_id" text NOT NULL,
	"photo_url" text NOT NULL,
	"exif_json" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sales" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"client_uuid" text NOT NULL,
	"pump_id" text NOT NULL,
	"employee_id" text,
	"fuel_card_id" text NOT NULL,
	"card_id_8_snapshot" text NOT NULL,
	"entry_method" "entry_method" NOT NULL,
	"chip_uid" text,
	"sun_counter" integer,
	"fuel_type" "fuel_type" NOT NULL,
	"litres" double precision NOT NULL,
	"taka_charged" double precision NOT NULL,
	"taka_subsidy_estimate" double precision DEFAULT 0 NOT NULL,
	"fee_taka" double precision DEFAULT 0.1 NOT NULL,
	"status" "sale_status" DEFAULT 'recorded' NOT NULL,
	"quota_status" "quota_status" DEFAULT 'within' NOT NULL,
	"dispensed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sales_client_uuid_unique" UNIQUE("client_uuid")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "subsidy_disbursements" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"sale_id" text NOT NULL,
	"user_id" text NOT NULL,
	"amount_taka" double precision NOT NULL,
	"mfs_provider" text,
	"mfs_txn_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"disbursed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "anomaly_alerts" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"subject_id" text NOT NULL,
	"subject_type" "anomaly_subject_type" NOT NULL,
	"subject_label" text NOT NULL,
	"score" double precision NOT NULL,
	"rule_ids" jsonb NOT NULL,
	"status" "anomaly_status" DEFAULT 'open' NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"action_taken" text,
	"appeal_status" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "audit_events" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"actor_user_id" text,
	"actor_role" text,
	"action" text NOT NULL,
	"resource" text NOT NULL,
	"target_id" text,
	"before_json" jsonb,
	"after_json" jsonb,
	"before_hash" text,
	"after_hash" text,
	"ip" text,
	"user_agent" text,
	"prev_hash" text,
	"signature" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "complaints" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"complainant_user_id" text NOT NULL,
	"target_pump_id" text,
	"target_employee_id" text,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	"evidence_urls" jsonb,
	"status" "complaint_status" DEFAULT 'open' NOT NULL,
	"resolved_by" text,
	"resolution_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "inspector_audits" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"inspector_id" text NOT NULL,
	"pump_id" text NOT NULL,
	"scheduled_date" timestamp with time zone NOT NULL,
	"completed_date" timestamp with time zone,
	"dipstick_l" integer,
	"totalizer_reading" integer,
	"photo_urls" jsonb,
	"variance_l" integer,
	"finding" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "reconciliation_records" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"pump_id" text NOT NULL,
	"date" timestamp with time zone NOT NULL,
	"dipstick_open_l" integer NOT NULL,
	"dipstick_close_l" integer NOT NULL,
	"totalizer_open" integer NOT NULL,
	"totalizer_close" integer NOT NULL,
	"recorded_sales_l" integer NOT NULL,
	"variance_l" integer NOT NULL,
	"variance_pct" double precision NOT NULL,
	"photo_urls" jsonb,
	"inspector_id" text,
	"status" "recon_status" DEFAULT 'ok' NOT NULL,
	"submitted_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "sanctions" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"subject_user_id" text,
	"subject_pump_id" text,
	"kind" "sanction_kind" NOT NULL,
	"reason" text NOT NULL,
	"imposed_by" text,
	"imposed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"lifted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "notices" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"title_en" text NOT NULL,
	"title_bn" text NOT NULL,
	"body_en" text,
	"body_bn" text,
	"tag_en" text,
	"tag_bn" text,
	"pdf_url" text,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"pinned" boolean DEFAULT false NOT NULL,
	"created_by" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pricing_history" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"field" text NOT NULL,
	"before_value" jsonb,
	"after_value" jsonb,
	"reason" text,
	"changed_by" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "system_config" (
	"id" text PRIMARY KEY NOT NULL,
	"per_refuel_fee_bdt" double precision DEFAULT 0.1 NOT NULL,
	"fee_allocation" jsonb NOT NULL,
	"printed_card_price" double precision DEFAULT 50 NOT NULL,
	"nfc_card_price" double precision DEFAULT 500 NOT NULL,
	"nfc_replacement_first" double precision DEFAULT 200 NOT NULL,
	"nfc_replacement_subsequent" double precision DEFAULT 500 NOT NULL,
	"express_courier" double precision DEFAULT 200 NOT NULL,
	"birth_cert_card_price" double precision DEFAULT 100 NOT NULL,
	"vehicle_allowances" jsonb NOT NULL,
	"purpose_formulas" jsonb NOT NULL,
	"anomaly_thresholds" jsonb NOT NULL,
	"recon_flag_pct" double precision DEFAULT 0.3 NOT NULL,
	"recon_suspend_pct" double precision DEFAULT 1 NOT NULL,
	"inspector_coverage_pct_per_day" double precision DEFAULT 20 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "issuance_terminals" ADD CONSTRAINT "issuance_terminals_office_id_offices_id_fk" FOREIGN KEY ("office_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "offices" ADD CONSTRAINT "offices_head_user_id_users_id_fk" FOREIGN KEY ("head_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "purposes" ADD CONSTRAINT "purposes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "purposes" ADD CONSTRAINT "purposes_approved_by_officer_id_users_id_fk" FOREIGN KEY ("approved_by_officer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "card_orders" ADD CONSTRAINT "card_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "card_orders" ADD CONSTRAINT "card_orders_card_id_fuel_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."fuel_cards"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "card_orders" ADD CONSTRAINT "card_orders_fulfillment_office_id_offices_id_fk" FOREIGN KEY ("fulfillment_office_id") REFERENCES "public"."offices"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "fuel_cards" ADD CONSTRAINT "fuel_cards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "revocation_list" ADD CONSTRAINT "revocation_list_fuel_card_id_fuel_cards_id_fk" FOREIGN KEY ("fuel_card_id") REFERENCES "public"."fuel_cards"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quota_states" ADD CONSTRAINT "quota_states_card_id_fuel_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."fuel_cards"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "wallet_events" ADD CONSTRAINT "wallet_events_wallet_id_wallets_id_fk" FOREIGN KEY ("wallet_id") REFERENCES "public"."wallets"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "wallets" ADD CONSTRAINT "wallets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "depot_dispatches" ADD CONSTRAINT "depot_dispatches_depot_id_depots_id_fk" FOREIGN KEY ("depot_id") REFERENCES "public"."depots"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "depot_dispatches" ADD CONSTRAINT "depot_dispatches_tanker_id_tankers_id_fk" FOREIGN KEY ("tanker_id") REFERENCES "public"."tankers"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "depot_dispatches" ADD CONSTRAINT "depot_dispatches_pump_id_pumps_id_fk" FOREIGN KEY ("pump_id") REFERENCES "public"."pumps"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "depots" ADD CONSTRAINT "depots_manager_user_id_users_id_fk" FOREIGN KEY ("manager_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pump_receipts" ADD CONSTRAINT "pump_receipts_dispatch_id_depot_dispatches_id_fk" FOREIGN KEY ("dispatch_id") REFERENCES "public"."depot_dispatches"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pump_receipts" ADD CONSTRAINT "pump_receipts_pump_id_pumps_id_fk" FOREIGN KEY ("pump_id") REFERENCES "public"."pumps"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pump_receipts" ADD CONSTRAINT "pump_receipts_signed_by_user_id_users_id_fk" FOREIGN KEY ("signed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pumps" ADD CONSTRAINT "pumps_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tanker_gps_pings" ADD CONSTRAINT "tanker_gps_pings_tanker_id_tankers_id_fk" FOREIGN KEY ("tanker_id") REFERENCES "public"."tankers"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "jerry_can_sale_evidence" ADD CONSTRAINT "jerry_can_sale_evidence_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sales" ADD CONSTRAINT "sales_pump_id_pumps_id_fk" FOREIGN KEY ("pump_id") REFERENCES "public"."pumps"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sales" ADD CONSTRAINT "sales_employee_id_users_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sales" ADD CONSTRAINT "sales_fuel_card_id_fuel_cards_id_fk" FOREIGN KEY ("fuel_card_id") REFERENCES "public"."fuel_cards"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "subsidy_disbursements" ADD CONSTRAINT "subsidy_disbursements_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "subsidy_disbursements" ADD CONSTRAINT "subsidy_disbursements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "anomaly_alerts" ADD CONSTRAINT "anomaly_alerts_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaints" ADD CONSTRAINT "complaints_complainant_user_id_users_id_fk" FOREIGN KEY ("complainant_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaints" ADD CONSTRAINT "complaints_target_pump_id_pumps_id_fk" FOREIGN KEY ("target_pump_id") REFERENCES "public"."pumps"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaints" ADD CONSTRAINT "complaints_target_employee_id_users_id_fk" FOREIGN KEY ("target_employee_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "complaints" ADD CONSTRAINT "complaints_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "inspector_audits" ADD CONSTRAINT "inspector_audits_inspector_id_users_id_fk" FOREIGN KEY ("inspector_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "inspector_audits" ADD CONSTRAINT "inspector_audits_pump_id_pumps_id_fk" FOREIGN KEY ("pump_id") REFERENCES "public"."pumps"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "reconciliation_records" ADD CONSTRAINT "reconciliation_records_pump_id_pumps_id_fk" FOREIGN KEY ("pump_id") REFERENCES "public"."pumps"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "reconciliation_records" ADD CONSTRAINT "reconciliation_records_inspector_id_users_id_fk" FOREIGN KEY ("inspector_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "reconciliation_records" ADD CONSTRAINT "reconciliation_records_submitted_by_users_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_subject_user_id_users_id_fk" FOREIGN KEY ("subject_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_subject_pump_id_pumps_id_fk" FOREIGN KEY ("subject_pump_id") REFERENCES "public"."pumps"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "sanctions" ADD CONSTRAINT "sanctions_imposed_by_users_id_fk" FOREIGN KEY ("imposed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "notices" ADD CONSTRAINT "notices_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pricing_history" ADD CONSTRAINT "pricing_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "system_config" ADD CONSTRAINT "system_config_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "offices_kind_geo_idx" ON "offices" USING btree ("kind","district","upazila");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_nid_idx" ON "users" USING btree ("nid_hash");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_status_idx" ON "users" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_roles_user_idx" ON "user_roles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_roles_role_idx" ON "user_roles" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purposes_user_idx" ON "purposes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "purposes_status_idx" ON "purposes" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "vehicles_owner_idx" ON "vehicles" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "card_orders_user_idx" ON "card_orders" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "card_orders_status_idx" ON "card_orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fuel_cards_user_idx" ON "fuel_cards" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fuel_cards_state_idx" ON "fuel_cards" USING btree ("state");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quota_states_card_period_idx" ON "quota_states" USING btree ("card_id","period_start");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wallet_events_wallet_idx" ON "wallet_events" USING btree ("wallet_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dispatches_status_idx" ON "depot_dispatches" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "dispatches_tanker_idx" ON "depot_dispatches" USING btree ("tanker_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pumps_district_idx" ON "pumps" USING btree ("district","upazila");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pumps_status_idx" ON "pumps" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tanker_gps_tanker_captured_idx" ON "tanker_gps_pings" USING btree ("tanker_id","captured_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_pump_dispensed_idx" ON "sales" USING btree ("pump_id","dispensed_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sales_card_idx" ON "sales" USING btree ("fuel_card_id","dispensed_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "anomaly_status_idx" ON "anomaly_alerts" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "anomaly_score_idx" ON "anomaly_alerts" USING btree ("score");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_action_idx" ON "audit_events" USING btree ("action","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_actor_idx" ON "audit_events" USING btree ("actor_user_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "complaints_complainant_idx" ON "complaints" USING btree ("complainant_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recon_pump_date_idx" ON "reconciliation_records" USING btree ("pump_id","date");
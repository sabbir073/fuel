-- Address + DOB + NID-last-4 for proper user profiles
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "nid_last4" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "date_of_birth" timestamp with time zone;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "address_division" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "address_district" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "address_upazila" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "address_area" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "address_line" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_verified_at" timestamp with time zone;

-- Phone OTP table for signup verification (and future phone-change flows)
CREATE TABLE IF NOT EXISTS "phone_otps" (
  "id"          text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
  "phone"       text NOT NULL,
  "code_hash"   text NOT NULL,
  "purpose"     text DEFAULT 'signup' NOT NULL,
  "expires_at"  timestamp with time zone NOT NULL,
  "consumed_at" timestamp with time zone,
  "attempts"    integer DEFAULT 0 NOT NULL,
  "created_at"  timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "phone_otps_phone_idx" ON "phone_otps" ("phone", "created_at");

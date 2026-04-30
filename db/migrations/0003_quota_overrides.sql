-- Per-user admin-set quota override (final, beats vehicle/purpose rules)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "quota_override_l" integer;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "quota_override_reason" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "quota_override_set_by" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "quota_override_set_at" timestamp with time zone;

DO $$ BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_quota_override_set_by_fk"
    FOREIGN KEY ("quota_override_set_by") REFERENCES "public"."users"("id") ON DELETE set null;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

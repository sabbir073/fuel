-- ─────────────────────────────────────────────────────────────────
-- 0001_rls_policies.sql
-- Hand-authored: enable Row-Level Security and add policies on every
-- public table. Drizzle does not model RLS / policies, so this is
-- applied by db/migrate.ts AFTER drizzle migrations.
--
-- Idempotent: every CREATE POLICY is wrapped in DROP POLICY IF EXISTS first.
-- ─────────────────────────────────────────────────────────────────

-- Helper: small wrapper around drop+create so this script is re-runnable.
-- (Postgres has CREATE OR REPLACE for many objects but not policies, hence the explicit drops.)

-- ── Owner-scoped tables ──────────────────────────────────────────
-- Customers can SELECT/UPDATE only their own rows. INSERTs go through
-- server actions (service role).

alter table "fuel_cards" enable row level security;
drop policy if exists "fuel_cards_select_own" on "fuel_cards";
create policy "fuel_cards_select_own" on "fuel_cards"
  for select using (user_id = (auth.uid())::text);
drop policy if exists "fuel_cards_update_own" on "fuel_cards";
create policy "fuel_cards_update_own" on "fuel_cards"
  for update using (user_id = (auth.uid())::text)
  with check (user_id = (auth.uid())::text and state in ('active','frozen'));

alter table "wallets" enable row level security;
drop policy if exists "wallets_select_own" on "wallets";
create policy "wallets_select_own" on "wallets"
  for select using (user_id = (auth.uid())::text);

alter table "wallet_events" enable row level security;
drop policy if exists "wallet_events_select_own" on "wallet_events";
create policy "wallet_events_select_own" on "wallet_events"
  for select using (
    exists (select 1 from "wallets" w
            where w.id = wallet_events.wallet_id and w.user_id = (auth.uid())::text)
  );

alter table "vehicles" enable row level security;
drop policy if exists "vehicles_select_own" on "vehicles";
create policy "vehicles_select_own" on "vehicles"
  for select using (owner_user_id = (auth.uid())::text);

alter table "purposes" enable row level security;
drop policy if exists "purposes_select_own" on "purposes";
create policy "purposes_select_own" on "purposes"
  for select using (user_id = (auth.uid())::text);
drop policy if exists "purposes_insert_own" on "purposes";
create policy "purposes_insert_own" on "purposes"
  for insert with check (user_id = (auth.uid())::text);

alter table "quota_states" enable row level security;
drop policy if exists "quota_states_select_own" on "quota_states";
create policy "quota_states_select_own" on "quota_states"
  for select using (
    exists (select 1 from "fuel_cards" c
            where c.id = quota_states.card_id and c.user_id = (auth.uid())::text)
  );

alter table "complaints" enable row level security;
drop policy if exists "complaints_select_own" on "complaints";
create policy "complaints_select_own" on "complaints"
  for select using (complainant_user_id = (auth.uid())::text);
drop policy if exists "complaints_insert_own" on "complaints";
create policy "complaints_insert_own" on "complaints"
  for insert with check (complainant_user_id = (auth.uid())::text);

alter table "card_orders" enable row level security;
drop policy if exists "card_orders_select_own" on "card_orders";
create policy "card_orders_select_own" on "card_orders"
  for select using (user_id = (auth.uid())::text);

-- ── Owner-via-card ───────────────────────────────────────────────

alter table "sales" enable row level security;
drop policy if exists "sales_select_owner" on "sales";
create policy "sales_select_owner" on "sales"
  for select using (
    exists (select 1 from "fuel_cards" c
            where c.id = sales.fuel_card_id and c.user_id = (auth.uid())::text)
  );

alter table "jerry_can_sale_evidence" enable row level security;
drop policy if exists "jerry_select_owner" on "jerry_can_sale_evidence";
create policy "jerry_select_owner" on "jerry_can_sale_evidence"
  for select using (
    exists (select 1 from "sales" s
            join "fuel_cards" c on c.id = s.fuel_card_id
            where s.id = jerry_can_sale_evidence.sale_id and c.user_id = (auth.uid())::text)
  );

alter table "subsidy_disbursements" enable row level security;
drop policy if exists "subsidy_select_owner" on "subsidy_disbursements";
create policy "subsidy_select_owner" on "subsidy_disbursements"
  for select using (user_id = (auth.uid())::text);

-- ── Government & supply-chain — anon-key denied ─────────────────
-- All officer dashboards go through server actions on the service role.

alter table "pumps"                  enable row level security;
alter table "depots"                 enable row level security;
alter table "tankers"                enable row level security;
alter table "depot_dispatches"       enable row level security;
alter table "pump_receipts"          enable row level security;
alter table "tanker_gps_pings"       enable row level security;
alter table "reconciliation_records" enable row level security;
alter table "inspector_audits"       enable row level security;
alter table "anomaly_alerts"         enable row level security;
alter table "sanctions"              enable row level security;

-- (No SELECT policies — RLS denies by default. Service role bypasses.)

-- ── System / RBAC — service role only ───────────────────────────

alter table "roles"             enable row level security;
alter table "permissions"       enable row level security;
alter table "role_permissions"  enable row level security;
alter table "user_roles"        enable row level security;
alter table "system_config"     enable row level security;
alter table "audit_events"      enable row level security;
alter table "revocation_list"   enable row level security;
alter table "pricing_history"   enable row level security;
alter table "offices"           enable row level security;
alter table "issuance_terminals" enable row level security;

-- Users table: customers can read their own row.
alter table "users" enable row level security;
drop policy if exists "users_select_own" on "users";
create policy "users_select_own" on "users"
  for select using (id = (auth.uid())::text);

-- ── Public ──────────────────────────────────────────────────────

alter table "notices" enable row level security;
drop policy if exists "notices_select_public" on "notices";
create policy "notices_select_public" on "notices"
  for select using (published_at <= now());

-- ── Append-only enforcement (triggers) ──────────────────────────

create or replace function nsfs_block_mutation() returns trigger language plpgsql as $$
begin
  raise exception 'Append-only table: % does not allow % operations',
    TG_TABLE_NAME, TG_OP;
end;
$$;

drop trigger if exists wallet_events_block_update on "wallet_events";
create trigger wallet_events_block_update
  before update or delete on "wallet_events"
  for each row execute function nsfs_block_mutation();

drop trigger if exists audit_events_block_update on "audit_events";
create trigger audit_events_block_update
  before update or delete on "audit_events"
  for each row execute function nsfs_block_mutation();

drop trigger if exists tanker_gps_block_update on "tanker_gps_pings";
create trigger tanker_gps_block_update
  before update or delete on "tanker_gps_pings"
  for each row execute function nsfs_block_mutation();

-- ─────────────────────────────────────────────────────────────────
-- 0002_views.sql
-- Materialized views powering national / regional / district dashboards.
-- Idempotent: drop+create.
-- ─────────────────────────────────────────────────────────────────

-- Daily fuel volume by fuel type, last 30 days.
drop materialized view if exists "sales_by_day_30d" cascade;
create materialized view "sales_by_day_30d" as
select
  date_trunc('day', dispensed_at)::date as day,
  fuel_type,
  count(*)         as txn_count,
  sum(litres)      as litres,
  sum(taka_charged) as taka_charged,
  sum(fee_taka)    as fee_collected
from "sales"
where dispensed_at >= now() - interval '30 days'
group by 1, 2;

create unique index if not exists sales_by_day_30d_pk
  on "sales_by_day_30d" (day, fuel_type);

-- Sales by district (current month-to-date).
drop materialized view if exists "sales_by_district_mtd" cascade;
create materialized view "sales_by_district_mtd" as
select
  p.district as district,
  count(*)   as txn_count,
  sum(s.litres)        as litres,
  sum(s.taka_charged)  as taka_charged
from "sales" s
join "pumps" p on p.id = s.pump_id
where s.dispensed_at >= date_trunc('month', now())
group by 1;

create unique index if not exists sales_by_district_mtd_pk
  on "sales_by_district_mtd" (district);

-- Sales by fuel type (MTD).
drop materialized view if exists "sales_by_fuel_type_mtd" cascade;
create materialized view "sales_by_fuel_type_mtd" as
select
  fuel_type,
  count(*) as txn_count,
  sum(litres) as litres
from "sales"
where dispensed_at >= date_trunc('month', now())
group by 1;

create unique index if not exists sales_by_fuel_type_mtd_pk
  on "sales_by_fuel_type_mtd" (fuel_type);

-- Sales by vehicle type (MTD).
drop materialized view if exists "sales_by_vehicle_type_mtd" cascade;
create materialized view "sales_by_vehicle_type_mtd" as
select
  v.type as vehicle_type,
  count(*) as txn_count,
  sum(s.litres) as litres
from "sales" s
join "fuel_cards" c on c.id = s.fuel_card_id
join "vehicles" v on v.owner_user_id = c.user_id
where s.dispensed_at >= date_trunc('month', now())
group by 1;

create unique index if not exists sales_by_vehicle_type_mtd_pk
  on "sales_by_vehicle_type_mtd" (vehicle_type);

-- National KPI snapshot (single-row materialized view).
drop materialized view if exists "national_kpis" cascade;
create materialized view "national_kpis" as
select
  (select coalesce(sum(litres), 0) from "sales"
     where dispensed_at >= current_date)                 as fuel_today_l,
  (select coalesce(sum(fee_taka), 0) from "sales"
     where dispensed_at >= current_date)                 as fee_revenue_today,
  (select coalesce(sum(litres), 0) from "sales"
     where dispensed_at >= date_trunc('month', now()))   as fuel_mtd_l,
  (select coalesce(sum(fee_taka), 0) from "sales"
     where dispensed_at >= date_trunc('month', now()))   as fee_revenue_mtd,
  (select count(*) from "anomaly_alerts" where status = 'open') as anomaly_open,
  (select count(*) from "reconciliation_records" where status = 'suspended')
                                                          as recon_failed_pumps,
  (select count(*) from "fuel_cards" where state = 'active')      as active_cards,
  (select count(*) from "users" where status = 'active')          as active_users,
  (select count(*) from "fuel_cards" where created_at >= current_date) as cards_issued_today;

-- (national_kpis is single-row; no unique index needed unless we want CONCURRENT refresh.)
create unique index if not exists national_kpis_singleton on "national_kpis" ((true));

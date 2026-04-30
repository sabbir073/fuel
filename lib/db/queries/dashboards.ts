import "server-only";
import { db } from "@/db/client";
import { sql, eq, and, gte, desc, count, sum, inArray } from "drizzle-orm";
import {
  sales, fuelCards, pumps, anomalyAlerts, reconciliationRecords,
  vehicles, purposes, wallets, walletEvents, quotaStates,
  depots, depotDispatches, tankers, complaints, notices,
  auditEvents, users, userRoles, roles,
} from "@/db/schema";
import {
  getActiveCard, getWallet, getCurrentQuota, listVehicles, listPurposes, listSalesForUser,
} from "./customers";
import { resolveQuotaForUser } from "./quota";

/* ─── Customer overview ───────────────────────────────────── */
export async function getCustomerOverview(userId: string) {
  const [card, wallet, vList, pList, resolvedQuota] = await Promise.all([
    getActiveCard(userId),
    getWallet(userId),
    listVehicles(userId),
    listPurposes(userId),
    resolveQuotaForUser(userId),
  ]);
  const usedSnapshot = card ? await getCurrentQuota(card.id) : null;
  // Live total from the resolver, used counter from the period snapshot.
  const quota = {
    allowanceLTotal: resolvedQuota.totalL,
    usedL: Number(usedSnapshot?.usedL ?? 0),
    exceededL: Number(usedSnapshot?.exceededL ?? 0),
    source: resolvedQuota.source,
  };
  const recent = await listSalesForUser(userId, 5);
  return { card, wallet, quota, vehicles: vList, purposes: pList, recentSales: recent };
}

/* ─── National KPIs (read from materialized view) ─────────── */
export async function getNationalKpis() {
  const r = await db.execute<{ [k: string]: number }>(sql`
    select fuel_today_l, fee_revenue_today, fuel_mtd_l, fee_revenue_mtd,
           anomaly_open, recon_failed_pumps, active_cards, active_users, cards_issued_today
    from national_kpis
  `);
  const row = (r as any)[0] ?? (r as any).rows?.[0] ?? null;
  return row ?? {
    fuel_today_l: 0, fee_revenue_today: 0, fuel_mtd_l: 0, fee_revenue_mtd: 0,
    anomaly_open: 0, recon_failed_pumps: 0, active_cards: 0, active_users: 0, cards_issued_today: 0,
  };
}

export async function getSalesByDay30d() {
  const r = await db.execute<{ day: string; fuel_type: string; litres: number; taka_charged: number }>(sql`
    select day::text, fuel_type::text, litres, taka_charged from sales_by_day_30d order by day asc
  `);
  return ((r as any).rows ?? r) as { day: string; fuel_type: string; litres: number; taka_charged: number }[];
}

export async function getSalesByDistrictMtd() {
  const r = await db.execute<{ district: string; litres: number; taka_charged: number }>(sql`
    select district, litres, taka_charged from sales_by_district_mtd order by litres desc
  `);
  return ((r as any).rows ?? r) as { district: string; litres: number; taka_charged: number }[];
}

export async function getSalesByFuelTypeMtd() {
  const r = await db.execute<{ fuel_type: string; litres: number }>(sql`
    select fuel_type::text, litres from sales_by_fuel_type_mtd order by litres desc
  `);
  return ((r as any).rows ?? r) as { fuel_type: string; litres: number }[];
}

export async function getSalesByVehicleTypeMtd() {
  const r = await db.execute<{ vehicle_type: string; litres: number }>(sql`
    select vehicle_type::text, litres from sales_by_vehicle_type_mtd order by litres desc
  `);
  return ((r as any).rows ?? r) as { vehicle_type: string; litres: number }[];
}

/** Composite per-pump risk ranking that combines:
 *   - sum of open/reviewing anomaly scores (weight 100)
 *   - count of flagged or suspended recon records (weight 30)
 *   - count of open anomalies (weight 10)
 *  Returns up to `limit` pumps that have any non-zero signal. */
export async function getTopAnomalousPumps(limit = 10) {
  const r = await db.execute<{
    id: string; label: string; score: number;
    anomaly_count: number; recon_flagged: number;
  }>(sql`
    with anomaly_agg as (
      select subject_id,
             sum(score)        as score_sum,
             count(*)::int     as anomaly_count
      from anomaly_alerts
      where subject_type = 'pump'
        and status in ('open', 'in_review')
      group by subject_id
    ),
    recon_agg as (
      select pump_id,
             count(*) filter (where status in ('flagged', 'suspended'))::int as flagged_count
      from reconciliation_records
      group by pump_id
    )
    select
      p.id,
      p.name as label,
      coalesce(a.score_sum, 0) * 100
        + coalesce(r.flagged_count, 0) * 30
        + coalesce(a.anomaly_count, 0) * 10 as score,
      coalesce(a.anomaly_count, 0)   as anomaly_count,
      coalesce(r.flagged_count, 0)   as recon_flagged
    from pumps p
    left join anomaly_agg a on a.subject_id = p.id
    left join recon_agg   r on r.pump_id    = p.id
    where coalesce(a.anomaly_count, 0) > 0
       or coalesce(r.flagged_count, 0) > 0
    order by score desc, p.name asc
    limit ${limit}
  `);
  return ((r as any).rows ?? r) as {
    id: string; label: string; score: number;
    anomaly_count: number; recon_flagged: number;
  }[];
}

/* ─── Pumps ───────────────────────────────────────────────── */
export async function listAllPumps() {
  return db.select().from(pumps).orderBy(pumps.district);
}
export async function getPumpById(pumpId: string) {
  const r = await db.select().from(pumps).where(eq(pumps.id, pumpId)).limit(1);
  return r[0] ?? null;
}
export async function getPumpByCode(code: string) {
  const r = await db.select().from(pumps).where(eq(pumps.bpcCode, code)).limit(1);
  return r[0] ?? null;
}
export async function listPumpsByOwner(ownerUserId: string) {
  return db.select().from(pumps).where(eq(pumps.ownerUserId, ownerUserId));
}

export async function getPumpTodayKpis(pumpId: string) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const rows = await db
    .select({
      cnt: sql<number>`count(*)::int`,
      litres: sql<number>`coalesce(sum(${sales.litres}), 0)::float`,
      fee: sql<number>`coalesce(sum(${sales.feeTaka}), 0)::float`,
    })
    .from(sales)
    .where(and(eq(sales.pumpId, pumpId), gte(sales.dispensedAt, today)));
  return rows[0] ?? { cnt: 0, litres: 0, fee: 0 };
}

/* ─── Depot ───────────────────────────────────────────────── */
export async function listDepots() {
  return db.select().from(depots);
}
export async function listDispatches(limit = 50) {
  return db.select().from(depotDispatches).orderBy(desc(depotDispatches.dispatchedAt)).limit(limit);
}
export async function listTankers() {
  return db.select().from(tankers);
}

/* ─── Recon / Anomalies / Complaints ──────────────────────── */
export async function listRecon(pumpId?: string) {
  if (pumpId) {
    return db
      .select()
      .from(reconciliationRecords)
      .where(eq(reconciliationRecords.pumpId, pumpId))
      .orderBy(desc(reconciliationRecords.date));
  }
  return db.select().from(reconciliationRecords).orderBy(desc(reconciliationRecords.date)).limit(50);
}

export async function listAnomalies(status?: "open" | "in_review" | "dismissed" | "actioned") {
  if (status) {
    return db.select().from(anomalyAlerts).where(eq(anomalyAlerts.status, status)).orderBy(desc(anomalyAlerts.score));
  }
  return db.select().from(anomalyAlerts).orderBy(desc(anomalyAlerts.score)).limit(100);
}

export async function listComplaints(status?: "open" | "in_progress" | "resolved" | "rejected") {
  if (status) {
    return db.select().from(complaints).where(eq(complaints.status, status)).orderBy(desc(complaints.createdAt));
  }
  return db.select().from(complaints).orderBy(desc(complaints.createdAt)).limit(100);
}

/* ─── Notices (public) ────────────────────────────────────── */
export async function listPublishedNotices(limit = 20) {
  return db
    .select()
    .from(notices)
    .where(sql`${notices.publishedAt} <= now()`)
    .orderBy(desc(notices.publishedAt))
    .limit(limit);
}

/* ─── Audit log ───────────────────────────────────────────── */
export async function listAuditEvents(limit = 100, actionPrefix?: string) {
  if (actionPrefix) {
    return db
      .select()
      .from(auditEvents)
      .where(sql`${auditEvents.action} like ${actionPrefix + "%"}`)
      .orderBy(desc(auditEvents.createdAt))
      .limit(limit);
  }
  return db.select().from(auditEvents).orderBy(desc(auditEvents.createdAt)).limit(limit);
}

/* ─── Pending purpose applications (UAO/UFO queue) ────────── */
export async function listPendingPurposes() {
  return db
    .select({
      id: purposes.id,
      userId: purposes.userId,
      kind: purposes.kind,
      refDocUrl: purposes.refDocUrl,
      allowanceL: purposes.allowanceL,
      createdAt: purposes.createdAt,
      userName: users.name,
    })
    .from(purposes)
    .innerJoin(users, eq(users.id, purposes.userId))
    .where(eq(purposes.status, "pending"))
    .orderBy(desc(purposes.createdAt));
}

/** Full purpose listing with applicant details, status filter, and pagination.
 *  Powers the admin approval queue. */
export async function listAllPurposes(opts: {
  status?: "pending" | "approved" | "rejected" | "expired";
  q?: string;
  limit?: number;
  offset?: number;
} = {}) {
  const limit = opts.limit ?? 25;
  const offset = opts.offset ?? 0;
  const conds: any[] = [sql`1 = 1`];
  if (opts.status) conds.push(sql`p.status = ${opts.status}::purpose_status`);
  if (opts.q && opts.q.trim().length >= 2) {
    const q = `%${opts.q.trim().toLowerCase()}%`;
    conds.push(sql`(
      lower(coalesce(u.name, '')) like ${q}
      or lower(coalesce(u.email, '')) like ${q}
      or coalesce(u.phone, '') like ${q}
    )`);
  }
  const where = sql.join(conds, sql` and `);

  const r = await db.execute<{
    id: string; user_id: string; user_name: string | null; user_email: string | null;
    user_phone: string | null; nid_last4: string | null;
    address_district: string | null; address_upazila: string | null;
    kind: string; status: string; allowance_l: number;
    ref_doc_url: string | null; rejection_reason: string | null;
    created_at: Date; approved_at: Date | null;
    valid_from: Date | null; valid_to: Date | null;
    approver_name: string | null;
  }>(sql`
    select p.id, p.user_id, u.name as user_name, u.email as user_email, u.phone as user_phone,
           u.nid_last4, u.address_district, u.address_upazila,
           p.kind::text, p.status::text, p.allowance_l,
           p.ref_doc_url, p.rejection_reason,
           p.created_at, p.approved_at, p.valid_from, p.valid_to,
           officer.name as approver_name
    from purposes p
    inner join users u on u.id = p.user_id
    left join users officer on officer.id = p.approved_by_officer_id
    where ${where}
    order by p.created_at desc
    limit ${limit}
    offset ${offset}
  `);
  return ((r as any).rows ?? r) as Array<{
    id: string; user_id: string; user_name: string | null; user_email: string | null;
    user_phone: string | null; nid_last4: string | null;
    address_district: string | null; address_upazila: string | null;
    kind: string; status: string; allowance_l: number;
    ref_doc_url: string | null; rejection_reason: string | null;
    created_at: Date; approved_at: Date | null;
    valid_from: Date | null; valid_to: Date | null;
    approver_name: string | null;
  }>;
}

export async function countAllPurposes(opts: { status?: string; q?: string } = {}) {
  const conds: any[] = [sql`1 = 1`];
  if (opts.status) conds.push(sql`p.status = ${opts.status}::purpose_status`);
  if (opts.q && opts.q.trim().length >= 2) {
    const q = `%${opts.q.trim().toLowerCase()}%`;
    conds.push(sql`(lower(coalesce(u.name, '')) like ${q} or lower(coalesce(u.email, '')) like ${q} or coalesce(u.phone, '') like ${q})`);
  }
  const where = sql.join(conds, sql` and `);
  const r = await db.execute<{ total: number }>(sql`
    select count(*)::int as total
    from purposes p
    inner join users u on u.id = p.user_id
    where ${where}
  `);
  return Number(((r as any).rows ?? r)[0]?.total ?? 0);
}

export async function purposeStatusCounts() {
  const r = await db.execute<{ status: string; count: number }>(sql`
    select status::text as status, count(*)::int as count
    from purposes
    group by status
  `);
  const rows = ((r as any).rows ?? r) as Array<{ status: string; count: number }>;
  const map: Record<string, number> = {};
  for (const row of rows) map[row.status] = Number(row.count);
  return map;
}

/* ─── RBAC views ──────────────────────────────────────────── */
export async function listAllUsers(limit = 200) {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      status: users.status,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(limit);
  return rows;
}

export async function listAllRoles() {
  return db.select().from(roles).orderBy(roles.code);
}

export async function getRolePermissionIds(roleId: string) {
  const rows = await db.execute<{ permission_id: string }>(sql`
    select permission_id from role_permissions where role_id = ${roleId}
  `);
  return ((rows as any).rows ?? rows).map((r: any) => r.permission_id);
}

export async function listAllPermissions() {
  const rows = await db.execute<{ id: string; code: string; resource: string; action: string }>(sql`
    select id, code, resource, action from permissions order by code
  `);
  return ((rows as any).rows ?? rows) as { id: string; code: string; resource: string; action: string }[];
}

/* ─── Treasury / wallet-event ledger ──────────────────────── */

export type WalletEventFilter = {
  kind?: string;
  userId?: string;
  q?: string;          // free-text search across user name/email
  fromDate?: Date;
  toDate?: Date;
  limit?: number;
  offset?: number;
};

function walletEventWhereClause(filter: WalletEventFilter) {
  const conds: any[] = [sql`1 = 1`];
  if (filter.kind) conds.push(sql`we.kind = ${filter.kind}::wallet_event_kind`);
  if (filter.userId) conds.push(sql`w.user_id = ${filter.userId}`);
  if (filter.fromDate) conds.push(sql`we.created_at >= ${filter.fromDate.toISOString()}`);
  if (filter.toDate) conds.push(sql`we.created_at <= ${filter.toDate.toISOString()}`);
  if (filter.q && filter.q.trim().length >= 2) {
    const q = `%${filter.q.trim().toLowerCase()}%`;
    conds.push(sql`(lower(coalesce(u.name, '')) like ${q} or lower(coalesce(u.email, '')) like ${q})`);
  }
  return sql.join(conds, sql` and `);
}

export async function listAllWalletEvents(filter: WalletEventFilter = {}) {
  const limit = filter.limit ?? 25;
  const offset = filter.offset ?? 0;
  const where = walletEventWhereClause(filter);

  const r = await db.execute<{
    id: string; created_at: Date;
    delta_taka: number; kind: string;
    ref_id: string | null; ref_type: string | null;
    user_id: string; user_name: string | null; user_email: string | null;
    wallet_balance_after: number | null;
  }>(sql`
    select we.id, we.created_at, we.delta_taka, we.kind, we.ref_id, we.ref_type,
           w.user_id, u.name as user_name, u.email as user_email,
           null::float as wallet_balance_after
    from wallet_events we
    join wallets w on w.id = we.wallet_id
    left join users u on u.id = w.user_id
    where ${where}
    order by we.created_at desc
    limit ${limit}
    offset ${offset}
  `);
  return ((r as any).rows ?? r) as Array<{
    id: string; created_at: Date;
    delta_taka: number; kind: string;
    ref_id: string | null; ref_type: string | null;
    user_id: string; user_name: string | null; user_email: string | null;
    wallet_balance_after: number | null;
  }>;
}

export async function countAllWalletEvents(filter: WalletEventFilter = {}) {
  const where = walletEventWhereClause(filter);
  const r = await db.execute<{ total: number }>(sql`
    select count(*)::int as total
    from wallet_events we
    join wallets w on w.id = we.wallet_id
    left join users u on u.id = w.user_id
    where ${where}
  `);
  const row = ((r as any).rows ?? r)[0];
  return Number(row?.total ?? 0);
}

/** Aggregate counts + totals per kind, optionally scoped to a user. */
export async function summarizeWalletEvents(filter: WalletEventFilter = {}) {
  const conds: any[] = [sql`1 = 1`];
  if (filter.userId) conds.push(sql`w.user_id = ${filter.userId}`);
  if (filter.fromDate) conds.push(sql`we.created_at >= ${filter.fromDate.toISOString()}`);
  if (filter.toDate) conds.push(sql`we.created_at <= ${filter.toDate.toISOString()}`);
  const where = sql.join(conds, sql` and `);

  const r = await db.execute<{ kind: string; count: number; total_in: number; total_out: number }>(sql`
    select we.kind,
           count(*)::int as count,
           coalesce(sum(case when we.delta_taka > 0 then we.delta_taka else 0 end), 0)::float  as total_in,
           coalesce(sum(case when we.delta_taka < 0 then -we.delta_taka else 0 end), 0)::float as total_out
    from wallet_events we
    join wallets w on w.id = we.wallet_id
    where ${where}
    group by we.kind
    order by we.kind
  `);
  return ((r as any).rows ?? r) as Array<{ kind: string; count: number; total_in: number; total_out: number }>;
}

/** Money in/out/net for the standard time buckets (today, week-to-date, month-to-date,
 *  year-to-date) plus the previous-day comparison so the UI can show deltas.
 *  Optionally scoped to a single user. */
export async function walletEventTimeBuckets(opts: { userId?: string } = {}) {
  const r = await db.execute<{
    bucket: string; total_in: number; total_out: number; count: number;
  }>(sql`
    with periods as (
      select 'today'      as bucket, date_trunc('day', now())    as start_at union all
      select 'yesterday'  as bucket, date_trunc('day', now() - interval '1 day') as start_at union all
      select 'wtd'        as bucket, date_trunc('week', now())   as start_at union all
      select 'mtd'        as bucket, date_trunc('month', now())  as start_at union all
      select 'ytd'        as bucket, date_trunc('year', now())   as start_at union all
      select 'lifetime'   as bucket, '1900-01-01'::timestamptz   as start_at
    ),
    period_ranges as (
      select bucket, start_at,
             case bucket
               when 'yesterday' then date_trunc('day', now())
               else now() + interval '1 day'
             end as end_at
      from periods
    )
    select pr.bucket,
           coalesce(sum(case when we.delta_taka > 0 then we.delta_taka else 0 end), 0)::float  as total_in,
           coalesce(sum(case when we.delta_taka < 0 then -we.delta_taka else 0 end), 0)::float as total_out,
           coalesce(count(we.id), 0)::int as count
    from period_ranges pr
    left join wallet_events we
      ${opts.userId
        ? sql`on we.created_at >= pr.start_at and we.created_at < pr.end_at and we.wallet_id in (select id from wallets where user_id = ${opts.userId})`
        : sql`on we.created_at >= pr.start_at and we.created_at < pr.end_at`}
    group by pr.bucket
  `);
  const rows = ((r as any).rows ?? r) as Array<{
    bucket: string; total_in: number; total_out: number; count: number;
  }>;
  const map: Record<string, { totalIn: number; totalOut: number; count: number }> = {};
  for (const x of rows) {
    map[x.bucket] = {
      totalIn: Number(x.total_in),
      totalOut: Number(x.total_out),
      count: Number(x.count),
    };
  }
  return map;
}

/** Daily money in/out for the last N days — feeds the trend chart. */
export async function walletEventDailyTrend(days = 30) {
  const r = await db.execute<{ day: string; total_in: number; total_out: number }>(sql`
    select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day,
           coalesce(sum(case when delta_taka > 0 then delta_taka else 0 end), 0)::float  as total_in,
           coalesce(sum(case when delta_taka < 0 then -delta_taka else 0 end), 0)::float as total_out
    from wallet_events
    where created_at >= now() - (${days} || ' days')::interval
    group by 1
    order by 1
  `);
  return ((r as any).rows ?? r) as Array<{ day: string; total_in: number; total_out: number }>;
}

/** Lighter query when you just need a user's wallet events with no filters. */
export async function listWalletEventsForUserId(userId: string, limit = 100, offset = 0) {
  const r = await db.execute<{
    id: string; created_at: Date; delta_taka: number; kind: string;
    ref_id: string | null; ref_type: string | null;
  }>(sql`
    select we.id, we.created_at, we.delta_taka, we.kind, we.ref_id, we.ref_type
    from wallet_events we
    join wallets w on w.id = we.wallet_id
    where w.user_id = ${userId}
    order by we.created_at desc
    limit ${limit}
    offset ${offset}
  `);
  return ((r as any).rows ?? r) as Array<{
    id: string; created_at: Date; delta_taka: number; kind: string;
    ref_id: string | null; ref_type: string | null;
  }>;
}

export async function countWalletEventsForUserId(userId: string) {
  const r = await db.execute<{ total: number }>(sql`
    select count(*)::int as total
    from wallet_events we
    join wallets w on w.id = we.wallet_id
    where w.user_id = ${userId}
  `);
  return Number(((r as any).rows ?? r)[0]?.total ?? 0);
}

/** Tankers + a best-effort current position. Fallback chain:
 *   1. Latest GPS ping (most accurate — for live in-transit tankers)
 *   2. Latest dispatch's pump lat/lng (for `discharging` status)
 *   3. Latest dispatch's depot lat/lng (for `loading` / `idle` after a trip)
 *   4. First depot in the system as a last-resort placeholder
 *  The `position_source` column tells the UI which fallback was used so we can
 *  distinguish "live GPS" markers from "estimated" ones. */
export async function listTankersWithLatestGps() {
  const r = await db.execute<{
    id: string; plate: string; capacity_l: number; gps_device_id: string | null;
    status: string; current_assignment_id: string | null;
    lat: number | null; lng: number | null; speed: number | null; heading: number | null;
    captured_at: Date | null;
    position_source: string;
  }>(sql`
    with latest_ping as (
      select distinct on (tanker_id)
        tanker_id, lat, lng, speed, heading, captured_at
      from tanker_gps_pings
      order by tanker_id, captured_at desc
    ),
    latest_dispatch as (
      select distinct on (tanker_id)
        tanker_id, depot_id, pump_id, status as dispatch_status, dispatched_at
      from depot_dispatches
      order by tanker_id, dispatched_at desc
    ),
    fallback_depot as (
      select id, geo_lat, geo_lng
      from depots
      where geo_lat is not null and geo_lng is not null
      order by name asc
      limit 1
    )
    select
      t.id, t.plate, t.capacity_l, t.gps_device_id, t.status, t.current_assignment_id,
      coalesce(p.lat, pmp.geo_lat, dep.geo_lat, fd.geo_lat)  as lat,
      coalesce(p.lng, pmp.geo_lng, dep.geo_lng, fd.geo_lng)  as lng,
      p.speed, p.heading, p.captured_at,
      case
        when p.lat is not null then 'live_gps'
        when t.status = 'discharging' and pmp.geo_lat is not null then 'pump'
        when pmp.geo_lat is not null or dep.geo_lat is not null then 'depot'
        when fd.geo_lat is not null then 'placeholder'
        else 'unknown'
      end as position_source
    from tankers t
    left join latest_ping     p   on p.tanker_id   = t.id
    left join latest_dispatch ld  on ld.tanker_id  = t.id
    left join pumps           pmp on pmp.id        = ld.pump_id  and t.status = 'discharging'
    left join depots          dep on dep.id        = ld.depot_id
    left join fallback_depot  fd  on true
    order by t.plate
  `);
  return ((r as any).rows ?? r) as Array<{
    id: string; plate: string; capacity_l: number; gps_device_id: string | null;
    status: string; current_assignment_id: string | null;
    lat: number | null; lng: number | null; speed: number | null; heading: number | null;
    captured_at: Date | null;
    position_source: string;
  }>;
}

export async function getTankerDetail(tankerId: string) {
  const r = await db.execute<{
    id: string; plate: string; capacity_l: number; gps_device_id: string | null;
    status: string; current_assignment_id: string | null; created_at: Date;
    dispatch_count: number;
  }>(sql`
    select t.id, t.plate, t.capacity_l, t.gps_device_id, t.status,
           t.current_assignment_id, t.created_at,
           (select count(*)::int from depot_dispatches dd where dd.tanker_id = t.id) as dispatch_count
    from tankers t where t.id = ${tankerId} limit 1
  `);
  const row = ((r as any).rows ?? r)[0];
  if (!row) return null;
  return {
    id: row.id,
    plate: row.plate,
    capacityL: row.capacity_l,
    gpsDeviceId: row.gps_device_id,
    status: row.status,
    currentAssignmentId: row.current_assignment_id,
    createdAt: row.created_at,
    dispatchCount: row.dispatch_count,
  };
}

export async function listTankerGpsHistory(tankerId: string, limit = 100) {
  const r = await db.execute<{ lat: number; lng: number; speed: number | null; heading: number | null; captured_at: Date }>(sql`
    select lat, lng, speed, heading, captured_at
    from tanker_gps_pings
    where tanker_id = ${tankerId}
    order by captured_at desc
    limit ${limit}
  `);
  return ((r as any).rows ?? r) as Array<{ lat: number; lng: number; speed: number | null; heading: number | null; captured_at: Date }>;
}

/** Today's cashier-driven top-ups for the given cashier user. */
export async function listCashierTopUpsToday(cashierUserId: string) {
  const r = await db.execute<{
    id: string; created_at: Date; delta_taka: number;
    method: string | null; card_id_8: string | null;
    customer_name: string | null;
  }>(sql`
    select we.id, we.created_at, we.delta_taka,
           we.metadata->>'method'    as method,
           we.metadata->>'cardId8'   as card_id_8,
           u.name                    as customer_name
    from wallet_events we
    join wallets w on w.id = we.wallet_id
    left join users u on u.id = w.user_id
    where we.kind = 'topup'
      and we.metadata->>'cashierId' = ${cashierUserId}
      and we.created_at >= date_trunc('day', now())
    order by we.created_at desc
  `);
  return ((r as any).rows ?? r) as Array<{
    id: string; created_at: Date; delta_taka: number;
    method: string | null; card_id_8: string | null;
    customer_name: string | null;
  }>;
}

/** Resolve the officer's geographic scope from their user_roles. Returns the
 *  first scoped district / upazila found (active assignments only). DC/UNO/UAO/UFO
 *  carry these as user_roles.scope_district / scope_upazila. */
export async function getOfficerScope(userId: string): Promise<{
  district: string | null;
  upazila: string | null;
}> {
  const r = await db.execute<{ scope_district: string | null; scope_upazila: string | null }>(sql`
    select scope_district, scope_upazila
    from user_roles
    where user_id = ${userId}
      and (scope_district is not null or scope_upazila is not null)
      and (expires_at is null or expires_at > now())
    order by granted_at desc
    limit 1
  `);
  const row = ((r as any).rows ?? r)[0];
  return {
    district: row?.scope_district ?? null,
    upazila: row?.scope_upazila ?? null,
  };
}

/** Pumps that the caller owns (`pumps.owner_user_id`) plus pumps where they hold
 *  any pump_* role assignment — so a pump_manager who isn't an owner still gets
 *  their assigned pump in the list. */
export async function listMyAccessiblePumps(userId: string) {
  const r = await db.execute<{
    id: string; bpc_code: string; name: string; district: string; upazila: string;
    status: string; my_role: string;
  }>(sql`
    select distinct p.id, p.bpc_code, p.name, p.district, p.upazila, p.status::text,
           coalesce(min(r.code), 'pump_owner') as my_role
    from pumps p
    left join user_roles ur on ur.scope_pump_id = p.id and ur.user_id = ${userId}
    left join roles      r  on r.id = ur.role_id
    where p.owner_user_id = ${userId} or ur.user_id = ${userId}
    group by p.id, p.bpc_code, p.name, p.district, p.upazila, p.status
    order by p.name
  `);
  return ((r as any).rows ?? r) as Array<{
    id: string; bpc_code: string; name: string; district: string; upazila: string;
    status: string; my_role: string;
  }>;
}

/** Pumps the caller can actually administer (owner-only). Used to gate the
 *  invite-employee flow — managers can see staff but only owners can invite. */
export async function listPumpsIOwn(userId: string) {
  return db
    .select()
    .from(pumps)
    .where(eq(pumps.ownerUserId, userId))
    .orderBy(pumps.name);
}

/** Pump staff scoped to the caller's accessible pumps. Returns one row per
 *  user×role assignment so a single user with multiple pump roles appears once
 *  per assignment. Includes today's sales count for attendants. */
export async function listMyPumpStaff(userId: string) {
  // 1. Resolve the pump ids I can see
  const pumpsAccess = await listMyAccessiblePumps(userId);
  const pumpIds = pumpsAccess.map((p) => p.id);
  if (pumpIds.length === 0) return { pumps: [], staff: [] };

  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);

  // 2. Today's sales-count per employee at my pumps (typed query — handles array binding correctly)
  const salesRows = await db
    .select({
      employeeId: sales.employeeId,
      cnt: sql<number>`count(*)::int`,
    })
    .from(sales)
    .where(and(
      inArray(sales.pumpId, pumpIds),
      gte(sales.dispensedAt, todayStart),
      sql`${sales.employeeId} is not null`,
    ))
    .groupBy(sales.employeeId);
  const salesToday = new Map<string, number>();
  for (const r of salesRows) {
    if (r.employeeId) salesToday.set(r.employeeId, Number(r.cnt));
  }

  // 3a. Owners — one row per (pump, owner_user)
  const ownerRows = await db
    .select({
      userId: users.id,
      userName: users.name,
      userEmail: users.email,
      userPhone: users.phone,
      userStatus: users.status,
      pumpId: pumps.id,
      pumpName: pumps.name,
      pumpBpc: pumps.bpcCode,
    })
    .from(pumps)
    .innerJoin(users, eq(users.id, pumps.ownerUserId))
    .where(inArray(pumps.id, pumpIds));

  // 3b. Staff via user_roles scoped to my pumps
  const staffRows = await db
    .select({
      userRoleId: userRoles.id,
      userId: users.id,
      userName: users.name,
      userEmail: users.email,
      userPhone: users.phone,
      userStatus: users.status,
      roleCode: roles.code,
      pumpId: pumps.id,
      pumpName: pumps.name,
      pumpBpc: pumps.bpcCode,
      grantedAt: userRoles.grantedAt,
    })
    .from(userRoles)
    .innerJoin(users, eq(users.id, userRoles.userId))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .innerJoin(pumps, eq(pumps.id, userRoles.scopePumpId))
    .where(and(
      inArray(userRoles.scopePumpId, pumpIds),
      inArray(roles.code, ["pump_manager", "pump_cashier", "pump_attendant"]),
    ));

  type StaffRow = {
    user_role_id: string | null;
    user_id: string;
    user_name: string | null;
    user_email: string | null;
    user_phone: string | null;
    user_status: string;
    role_code: string;
    pump_id: string | null;
    pump_name: string | null;
    pump_bpc: string | null;
    granted_at: Date | null;
    sales_today: number;
  };

  const merged: StaffRow[] = [
    ...ownerRows.map((o): StaffRow => ({
      user_role_id: null,
      user_id: o.userId,
      user_name: o.userName,
      user_email: o.userEmail,
      user_phone: o.userPhone,
      user_status: o.userStatus,
      role_code: "pump_owner",
      pump_id: o.pumpId,
      pump_name: o.pumpName,
      pump_bpc: o.pumpBpc,
      granted_at: null,
      sales_today: salesToday.get(o.userId) ?? 0,
    })),
    ...staffRows.map((s): StaffRow => ({
      user_role_id: s.userRoleId,
      user_id: s.userId,
      user_name: s.userName,
      user_email: s.userEmail,
      user_phone: s.userPhone,
      user_status: s.userStatus,
      role_code: s.roleCode,
      pump_id: s.pumpId,
      pump_name: s.pumpName,
      pump_bpc: s.pumpBpc,
      granted_at: s.grantedAt,
      sales_today: salesToday.get(s.userId) ?? 0,
    })),
  ];

  // Sort: pump name → role priority → user name
  const rolePriority: Record<string, number> = {
    pump_owner: 0, pump_manager: 1, pump_cashier: 2, pump_attendant: 3,
  };
  merged.sort((a, b) => {
    const pn = (a.pump_name ?? "").localeCompare(b.pump_name ?? "");
    if (pn !== 0) return pn;
    const rp = (rolePriority[a.role_code] ?? 99) - (rolePriority[b.role_code] ?? 99);
    if (rp !== 0) return rp;
    return (a.user_name ?? "").localeCompare(b.user_name ?? "");
  });

  return { pumps: pumpsAccess, staff: merged };
}

/** Live vehicle-type allowances + purpose formulas — read by the register page so
 *  the customer-facing dropdowns reflect what admin actually set in /admin/pricing. */
export async function getRegistrationConfig() {
  const r = await db.execute<{
    vehicle_allowances: Record<string, number>;
    purpose_formulas: Record<string, string>;
    per_refuel_fee_bdt: number;
  }>(sql`
    select vehicle_allowances, purpose_formulas, per_refuel_fee_bdt
    from system_config where id = 'singleton' limit 1
  `);
  const row = ((r as any).rows ?? r)[0];
  return {
    vehicleAllowances: (row?.vehicle_allowances ?? {}) as Record<string, number>,
    purposeFormulas: (row?.purpose_formulas ?? {}) as Record<string, string>,
    perRefuelFeeBdt: Number(row?.per_refuel_fee_bdt ?? 0.10),
  };
}

/** Users who carry the `depot_manager` role — eligible to be assigned as depot.manager. */
export async function listEligibleDepotManagers() {
  const r = await db.execute<{ id: string; name: string; email: string }>(sql`
    select u.id, u.name, u.email
    from users u
    join user_roles ur on ur.user_id = u.id
    join roles r on r.id = ur.role_id
    where r.code = 'depot_manager' and u.status = 'active'
    order by coalesce(u.name, u.email)
  `);
  return ((r as any).rows ?? r) as { id: string; name: string; email: string }[];
}

export async function getDepotDetail(depotId: string) {
  const r = await db.execute<{
    id: string; bpc_code: string; name: string; district: string;
    geo_lat: number | null; geo_lng: number | null;
    manager_user_id: string | null; manager_name: string | null; manager_email: string | null;
    dispatch_count: number;
  }>(sql`
    select d.id, d.bpc_code, d.name, d.district, d.geo_lat, d.geo_lng,
           d.manager_user_id, u.name as manager_name, u.email as manager_email,
           (select count(*)::int from depot_dispatches dd where dd.depot_id = d.id) as dispatch_count
    from depots d
    left join users u on u.id = d.manager_user_id
    where d.id = ${depotId}
    limit 1
  `);
  const row = ((r as any).rows ?? r)[0];
  if (!row) return null;
  return {
    id: row.id,
    bpcCode: row.bpc_code,
    name: row.name,
    district: row.district,
    geoLat: row.geo_lat,
    geoLng: row.geo_lng,
    managerUserId: row.manager_user_id,
    managerName: row.manager_name,
    managerEmail: row.manager_email,
    dispatchCount: row.dispatch_count,
  };
}

/** Users who carry the `pump_owner` role — eligible to be assigned as pump.owner. */
export async function listEligiblePumpOwners() {
  const r = await db.execute<{ id: string; name: string; email: string }>(sql`
    select u.id, u.name, u.email
    from users u
    join user_roles ur on ur.user_id = u.id
    join roles r on r.id = ur.role_id
    where r.code = 'pump_owner' and u.status = 'active'
    order by coalesce(u.name, u.email)
  `);
  return ((r as any).rows ?? r) as { id: string; name: string; email: string }[];
}

/** User profile + each assigned role with scope and the granting metadata. */
export async function getUserDetail(userId: string) {
  const userRow = (await db.select().from(users).where(eq(users.id, userId)).limit(1))[0];
  if (!userRow) return null;

  const assignments = await db
    .select({
      id: userRoles.id,
      roleId: userRoles.roleId,
      roleCode: roles.code,
      roleName: roles.name,
      scopeType: roles.scopeType,
      scopeDistrict: userRoles.scopeDistrict,
      scopeUpazila: userRoles.scopeUpazila,
      scopePumpId: userRoles.scopePumpId,
      scopeDepotId: userRoles.scopeDepotId,
      grantedAt: userRoles.grantedAt,
      expiresAt: userRoles.expiresAt,
    })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, userId))
    .orderBy(roles.code);

  return { user: userRow, assignments };
}

export async function getEffectivePermissions(userId: string) {
  const rows = await db.execute<{ permission_code: string; role_code: string }>(sql`
    select p.code as permission_code, r.code as role_code
    from user_roles ur
    join roles r on r.id = ur.role_id
    join role_permissions rp on rp.role_id = r.id
    join permissions p on p.id = rp.permission_id
    where ur.user_id = ${userId}
    order by p.code
  `);
  return ((rows as any).rows ?? rows) as { permission_code: string; role_code: string }[];
}

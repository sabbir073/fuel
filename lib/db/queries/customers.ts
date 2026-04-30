import "server-only";
import { db } from "@/db/client";
import { eq, desc, and, gte, lte, inArray, sql } from "drizzle-orm";
import {
  users, vehicles, purposes, fuelCards, wallets, walletEvents,
  quotaStates, sales, complaints, cardRequests, cardOrders,
} from "@/db/schema";

export async function getUserById(userId: string) {
  const r = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return r[0] ?? null;
}

export async function listVehicles(userId: string) {
  return db.select().from(vehicles).where(eq(vehicles.ownerUserId, userId)).orderBy(desc(vehicles.createdAt));
}

export async function listPurposes(userId: string) {
  return db.select().from(purposes).where(eq(purposes.userId, userId)).orderBy(desc(purposes.createdAt));
}

export async function getActiveCard(userId: string) {
  const r = await db
    .select()
    .from(fuelCards)
    .where(eq(fuelCards.userId, userId))
    .orderBy(desc(fuelCards.createdAt))
    .limit(1);
  return r[0] ?? null;
}

export async function getWallet(userId: string) {
  const r = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
  return r[0] ?? null;
}

export async function listWalletEvents(walletId: string, limit = 50, offset = 0) {
  return db
    .select()
    .from(walletEvents)
    .where(eq(walletEvents.walletId, walletId))
    .orderBy(desc(walletEvents.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function countWalletEvents(walletId: string) {
  const r = await db.execute<{ total: number }>(sql`
    select count(*)::int as total from wallet_events where wallet_id = ${walletId}
  `);
  return Number(((r as any).rows ?? r)[0]?.total ?? 0);
}

export async function getCurrentQuota(cardId: string) {
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const r = await db
    .select()
    .from(quotaStates)
    .where(and(eq(quotaStates.cardId, cardId), gte(quotaStates.periodStart, start)))
    .limit(1);
  return r[0] ?? null;
}

export async function listSalesForUser(userId: string, limit = 50, offset = 0) {
  // Includes pump name for friendly display.
  const r = await db.execute<{
    id: string; pump_id: string; pump_name: string | null; pump_bpc: string | null;
    fuel_card_id: string; card_id_8_snapshot: string;
    fuel_type: string; litres: number; taka_charged: number; fee_taka: number;
    entry_method: string; status: string; quota_status: string;
    dispensed_at: Date;
  }>(sql`
    select s.id, s.pump_id, p.name as pump_name, p.bpc_code as pump_bpc,
           s.fuel_card_id, s.card_id_8_snapshot,
           s.fuel_type::text, s.litres, s.taka_charged, s.fee_taka,
           s.entry_method::text, s.status::text, s.quota_status::text,
           s.dispensed_at
    from sales s
    inner join fuel_cards c on c.id = s.fuel_card_id
    left join pumps p on p.id = s.pump_id
    where c.user_id = ${userId}
    order by s.dispensed_at desc
    limit ${limit}
    offset ${offset}
  `);
  const rows = ((r as any).rows ?? r) as any[];
  return rows.map((s) => ({
    id: s.id,
    pumpId: s.pump_id,
    pumpName: s.pump_name as string | null,
    pumpBpc: s.pump_bpc as string | null,
    fuelCardId: s.fuel_card_id,
    cardId8: s.card_id_8_snapshot,
    fuelType: s.fuel_type,
    litres: Number(s.litres),
    takaCharged: Number(s.taka_charged),
    feeTaka: Number(s.fee_taka),
    entryMethod: s.entry_method,
    status: s.status,
    quotaStatus: s.quota_status,
    dispensedAt: new Date(s.dispensed_at),
  }));
}

export async function listComplaintsForUser(userId: string) {
  return db
    .select()
    .from(complaints)
    .where(eq(complaints.complainantUserId, userId))
    .orderBy(desc(complaints.createdAt));
}

/** Cards owned by user — including revoked ones, so the UI can offer restore/reorder. */
export async function listAllCardsForUser(userId: string) {
  return db
    .select()
    .from(fuelCards)
    .where(eq(fuelCards.userId, userId))
    .orderBy(desc(fuelCards.createdAt));
}

export async function listCardRequestsForUser(userId: string) {
  return db
    .select()
    .from(cardRequests)
    .where(eq(cardRequests.userId, userId))
    .orderBy(desc(cardRequests.createdAt));
}

/* ─── Fuel usage stats (customer-facing) ──────────────────── */

export async function getUsageBuckets(userId: string) {
  const r = await db.execute<{
    bucket: string;
    litres: number; taka: number; fee: number; count: number;
  }>(sql`
    with periods as (
      select 'today'      as bucket, date_trunc('day', now())   as start_at union all
      select 'wtd'        as bucket, date_trunc('week', now())  as start_at union all
      select 'mtd'        as bucket, date_trunc('month', now()) as start_at union all
      select 'ytd'        as bucket, date_trunc('year', now())  as start_at union all
      select 'lifetime'   as bucket, '1900-01-01'::timestamptz  as start_at
    )
    select pr.bucket,
           coalesce(sum(s.litres), 0)::float          as litres,
           coalesce(sum(s.taka_charged), 0)::float    as taka,
           coalesce(sum(s.fee_taka), 0)::float        as fee,
           coalesce(count(s.id), 0)::int              as count
    from periods pr
    left join sales s on s.dispensed_at >= pr.start_at
      and s.fuel_card_id in (select id from fuel_cards where user_id = ${userId})
    group by pr.bucket
  `);
  const rows = ((r as any).rows ?? r) as Array<{
    bucket: string; litres: number; taka: number; fee: number; count: number;
  }>;
  const map: Record<string, { litres: number; taka: number; fee: number; count: number }> = {};
  for (const x of rows) {
    map[x.bucket] = {
      litres: Number(x.litres), taka: Number(x.taka),
      fee: Number(x.fee), count: Number(x.count),
    };
  }
  return map;
}

export async function getUsageByFuelType(userId: string) {
  const r = await db.execute<{ fuel_type: string; litres: number; taka: number }>(sql`
    select s.fuel_type::text,
           coalesce(sum(s.litres), 0)::float       as litres,
           coalesce(sum(s.taka_charged), 0)::float as taka
    from sales s
    where s.fuel_card_id in (select id from fuel_cards where user_id = ${userId})
    group by s.fuel_type
    order by litres desc
  `);
  return ((r as any).rows ?? r) as Array<{ fuel_type: string; litres: number; taka: number }>;
}

export async function getUsageByMonth(userId: string, months = 12) {
  const r = await db.execute<{ month: string; litres: number; taka: number; count: number }>(sql`
    select to_char(date_trunc('month', s.dispensed_at), 'YYYY-MM') as month,
           coalesce(sum(s.litres), 0)::float       as litres,
           coalesce(sum(s.taka_charged), 0)::float as taka,
           count(*)::int                           as count
    from sales s
    where s.fuel_card_id in (select id from fuel_cards where user_id = ${userId})
      and s.dispensed_at >= now() - (${months} || ' months')::interval
    group by 1
    order by 1
  `);
  return ((r as any).rows ?? r) as Array<{ month: string; litres: number; taka: number; count: number }>;
}

export async function countSalesForUser(userId: string) {
  const r = await db.execute<{ total: number }>(sql`
    select count(*)::int as total
    from sales
    where fuel_card_id in (select id from fuel_cards where user_id = ${userId})
  `);
  return Number(((r as any).rows ?? r)[0]?.total ?? 0);
}

export async function listCardOrdersForUser(userId: string) {
  return db
    .select()
    .from(cardOrders)
    .where(eq(cardOrders.userId, userId))
    .orderBy(desc(cardOrders.orderedAt));
}

export async function listAllCardOrders(filter?: { status?: string }) {
  const r = await db.execute<{
    id: string; user_id: string; user_name: string | null; user_email: string | null;
    card_id: string | null; card_id_8: string | null;
    kind: string; fee_taka: number; status: string;
    courier_partner: string | null; tracking_id: string | null;
    ordered_at: Date; fulfilled_at: Date | null;
  }>(sql`
    select o.id, o.user_id, u.name as user_name, u.email as user_email,
           o.card_id, c.card_id_8,
           o.kind, o.fee_taka, o.status,
           o.courier_partner, o.tracking_id,
           o.ordered_at, o.fulfilled_at
    from card_orders o
    left join users u on u.id = o.user_id
    left join fuel_cards c on c.id = o.card_id
    ${filter?.status ? sql`where o.status = ${filter.status}` : sql``}
    order by o.ordered_at desc
    limit 500
  `);
  return ((r as any).rows ?? r) as Array<{
    id: string; user_id: string; user_name: string | null; user_email: string | null;
    card_id: string | null; card_id_8: string | null;
    kind: string; fee_taka: number; status: string;
    courier_partner: string | null; tracking_id: string | null;
    ordered_at: Date; fulfilled_at: Date | null;
  }>;
}

export async function listPendingCardRequestsAdmin(limit = 200) {
  return db
    .select({
      id: cardRequests.id,
      kind: cardRequests.kind,
      reason: cardRequests.reason,
      status: cardRequests.status,
      createdAt: cardRequests.createdAt,
      userId: cardRequests.userId,
      userName: users.name,
      userEmail: users.email,
      oldCardId: cardRequests.oldCardId,
      oldCardId8: fuelCards.cardId8,
    })
    .from(cardRequests)
    .leftJoin(users, eq(users.id, cardRequests.userId))
    .leftJoin(fuelCards, eq(fuelCards.id, cardRequests.oldCardId))
    .where(eq(cardRequests.status, "pending"))
    .orderBy(desc(cardRequests.createdAt))
    .limit(limit);
}

export async function listAllCardRequestsAdmin(limit = 200) {
  return db
    .select({
      id: cardRequests.id,
      kind: cardRequests.kind,
      reason: cardRequests.reason,
      status: cardRequests.status,
      createdAt: cardRequests.createdAt,
      decidedAt: cardRequests.decidedAt,
      decisionNote: cardRequests.decisionNote,
      userId: cardRequests.userId,
      userName: users.name,
      userEmail: users.email,
      oldCardId: cardRequests.oldCardId,
      oldCardId8: fuelCards.cardId8,
    })
    .from(cardRequests)
    .leftJoin(users, eq(users.id, cardRequests.userId))
    .leftJoin(fuelCards, eq(fuelCards.id, cardRequests.oldCardId))
    .orderBy(desc(cardRequests.createdAt))
    .limit(limit);
}

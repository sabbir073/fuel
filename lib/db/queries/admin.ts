import "server-only";
import { db } from "@/db/client";
import { eq, desc, and, sql, gte, like, or, inArray } from "drizzle-orm";
import {
  pumps, depots, tankers, fuelCards, users, sales, walletEvents,
  depotDispatches, pumpReceipts, vehicles, purposes, complaints,
  systemConfig, anomalyAlerts, sanctions, reconciliationRecords, wallets,
} from "@/db/schema";

export async function listAllPumpsWithStats() {
  const rows = await db
    .select({
      id: pumps.id,
      bpcCode: pumps.bpcCode,
      name: pumps.name,
      district: pumps.district,
      upazila: pumps.upazila,
      status: pumps.status,
      complianceScore: pumps.complianceScore,
      ownerName: users.name,
      ownerEmail: users.email,
    })
    .from(pumps)
    .leftJoin(users, eq(users.id, pumps.ownerUserId))
    .orderBy(pumps.district, pumps.name);
  return rows;
}

export async function getPumpDetail(pumpId: string) {
  const r = await db
    .select({
      id: pumps.id,
      bpcCode: pumps.bpcCode,
      name: pumps.name,
      district: pumps.district,
      upazila: pumps.upazila,
      status: pumps.status,
      complianceScore: pumps.complianceScore,
      geoLat: pumps.geoLat,
      geoLng: pumps.geoLng,
      ownerName: users.name,
      ownerEmail: users.email,
      ownerId: users.id,
    })
    .from(pumps)
    .leftJoin(users, eq(users.id, pumps.ownerUserId))
    .where(eq(pumps.id, pumpId))
    .limit(1);
  return r[0] ?? null;
}

export async function getPumpAggregates(pumpId: string) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);

  const todayRow = await db
    .select({
      cnt: sql<number>`count(*)::int`,
      litres: sql<number>`coalesce(sum(${sales.litres}),0)::float`,
      taka: sql<number>`coalesce(sum(${sales.takaCharged}),0)::float`,
    })
    .from(sales)
    .where(and(eq(sales.pumpId, pumpId), gte(sales.dispensedAt, today)));

  const mtdRow = await db
    .select({
      cnt: sql<number>`count(*)::int`,
      litres: sql<number>`coalesce(sum(${sales.litres}),0)::float`,
      taka: sql<number>`coalesce(sum(${sales.takaCharged}),0)::float`,
    })
    .from(sales)
    .where(and(eq(sales.pumpId, pumpId), gte(sales.dispensedAt, monthStart)));

  const recentSales = await db
    .select()
    .from(sales)
    .where(eq(sales.pumpId, pumpId))
    .orderBy(desc(sales.dispensedAt))
    .limit(20);

  const recon = await db
    .select()
    .from(reconciliationRecords)
    .where(eq(reconciliationRecords.pumpId, pumpId))
    .orderBy(desc(reconciliationRecords.date))
    .limit(10);

  const incomingDispatches = await db
    .select()
    .from(depotDispatches)
    .where(eq(depotDispatches.pumpId, pumpId))
    .orderBy(desc(depotDispatches.dispatchedAt))
    .limit(10);

  return {
    today: todayRow[0],
    mtd: mtdRow[0],
    recentSales,
    recon,
    incomingDispatches,
  };
}

export async function listAllDepotsWithStats() {
  const rows = await db
    .select({
      id: depots.id,
      bpcCode: depots.bpcCode,
      name: depots.name,
      district: depots.district,
      managerName: users.name,
      managerEmail: users.email,
    })
    .from(depots)
    .leftJoin(users, eq(users.id, depots.managerUserId))
    .orderBy(depots.district);
  return rows;
}

export async function listAllTankers() {
  return db.select().from(tankers).orderBy(tankers.plate);
}

export async function listAllCards(filter?: string) {
  const w = filter
    ? or(like(fuelCards.cardId8, `%${filter}%`), like(users.email, `%${filter}%`), like(users.name, `%${filter}%`))
    : undefined;
  const q = db
    .select({
      id: fuelCards.id,
      cardId8: fuelCards.cardId8,
      hasNfc: fuelCards.hasNfc,
      hasPrinted: fuelCards.hasPrinted,
      state: fuelCards.state,
      stateReason: fuelCards.stateReason,
      issuedAt: fuelCards.issuedAt,
      userId: fuelCards.userId,
      userName: users.name,
      userEmail: users.email,
    })
    .from(fuelCards)
    .leftJoin(users, eq(users.id, fuelCards.userId))
    .orderBy(desc(fuelCards.issuedAt))
    .limit(200);
  if (w) return q.where(w);
  return q;
}

export async function getAdminFinancialKpis() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const yearStart = new Date(); yearStart.setMonth(0); yearStart.setDate(1); yearStart.setHours(0, 0, 0, 0);

  const feeToday = await db.select({ v: sql<number>`coalesce(sum(${sales.feeTaka}),0)::float` })
    .from(sales).where(gte(sales.dispensedAt, today));
  const feeMtd = await db.select({ v: sql<number>`coalesce(sum(${sales.feeTaka}),0)::float` })
    .from(sales).where(gte(sales.dispensedAt, monthStart));
  const feeYtd = await db.select({ v: sql<number>`coalesce(sum(${sales.feeTaka}),0)::float` })
    .from(sales).where(gte(sales.dispensedAt, yearStart));
  const cardSalesMtd = await db.select({ v: sql<number>`coalesce(sum(${walletEvents.deltaTaka})*-1,0)::float` })
    .from(walletEvents).where(and(eq(walletEvents.refType, "card_order"), gte(walletEvents.createdAt, monthStart)));
  const litreToday = await db.select({ v: sql<number>`coalesce(sum(${sales.litres}),0)::float` })
    .from(sales).where(gte(sales.dispensedAt, today));
  const litreMtd = await db.select({ v: sql<number>`coalesce(sum(${sales.litres}),0)::float` })
    .from(sales).where(gte(sales.dispensedAt, monthStart));

  return {
    feeToday: Number(feeToday[0]?.v ?? 0),
    feeMtd: Number(feeMtd[0]?.v ?? 0),
    feeYtd: Number(feeYtd[0]?.v ?? 0),
    cardSalesMtd: Number(cardSalesMtd[0]?.v ?? 0),
    litreToday: Number(litreToday[0]?.v ?? 0),
    litreMtd: Number(litreMtd[0]?.v ?? 0),
  };
}

export async function getAdminCounts() {
  const counts = await db.execute(sql`
    select
      (select count(*) from users)                            as user_count,
      (select count(*) from users where status='active')      as user_active,
      (select count(*) from fuel_cards where state='active')  as cards_active,
      (select count(*) from pumps)                            as pump_count,
      (select count(*) from pumps where status='active')      as pump_active,
      (select count(*) from depots)                           as depot_count,
      (select count(*) from tankers)                          as tanker_count,
      (select count(*) from depot_dispatches where status in ('loading','in_transit','discharging'))
                                                              as dispatch_open,
      (select count(*) from anomaly_alerts where status='open') as anomaly_open,
      (select count(*) from complaints where status='open')   as complaint_open,
      (select count(*) from purposes where status='pending')  as purpose_pending
  `);
  return ((counts as any).rows ?? counts)[0] ?? {};
}

/* ─── Depot scoped ─────────────────────────────────────── */
export async function getDepotStock() {
  // Compute per-fuel-type stock = recent dispatches volumes minus delivered
  // This is a simplified calc; real depots would have a tank-level meter.
  const rows = await db.execute(sql`
    select fuel_type::text as fuel_type,
           sum(volume_l)::int as outbound_total,
           count(*)::int as dispatch_count
    from depot_dispatches
    where dispatched_at >= now() - interval '30 days'
    group by fuel_type
  `);
  return ((rows as any).rows ?? rows) as { fuel_type: string; outbound_total: number; dispatch_count: number }[];
}

export async function listDispatchesWithJoins() {
  return db
    .select({
      id: depotDispatches.id,
      arc: depotDispatches.arcCode,
      fuelType: depotDispatches.fuelType,
      volumeL: depotDispatches.volumeL,
      status: depotDispatches.status,
      dispatchedAt: depotDispatches.dispatchedAt,
      depotId: depotDispatches.depotId,
      depotName: depots.name,
      pumpId: depotDispatches.pumpId,
      pumpName: pumps.name,
      tankerId: depotDispatches.tankerId,
      tankerPlate: tankers.plate,
    })
    .from(depotDispatches)
    .leftJoin(depots, eq(depots.id, depotDispatches.depotId))
    .leftJoin(pumps, eq(pumps.id, depotDispatches.pumpId))
    .leftJoin(tankers, eq(tankers.id, depotDispatches.tankerId))
    .orderBy(desc(depotDispatches.dispatchedAt))
    .limit(50);
}

/* ─── Pump owner scoped ───────────────────────────────────── */
export async function getOwnerOverview(ownerUserId: string) {
  const ownerPumps = await db.select().from(pumps).where(eq(pumps.ownerUserId, ownerUserId));
  if (ownerPumps.length === 0) return { pumps: [], totals: { cnt: 0, litres: 0, taka: 0 } };

  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const ids = ownerPumps.map((p) => p.id);

  // Use the typed query builder — Drizzle handles array binding for `inArray`
  // correctly across postgres-js, where raw `any(${ids})` would mis-encode.
  const totalsRows = await db
    .select({
      cnt: sql<number>`count(*)::int`,
      litres: sql<number>`coalesce(sum(${sales.litres}), 0)::float`,
      taka: sql<number>`coalesce(sum(${sales.takaCharged}), 0)::float`,
    })
    .from(sales)
    .where(and(inArray(sales.pumpId, ids), gte(sales.dispensedAt, monthStart)));
  const totalsRow = totalsRows[0] ?? { cnt: 0, litres: 0, taka: 0 };

  // Per-pump breakdown
  const perPumpRows = await db
    .select({
      pumpId: sales.pumpId,
      cnt: sql<number>`count(*)::int`,
      litres: sql<number>`coalesce(sum(${sales.litres}), 0)::float`,
      taka: sql<number>`coalesce(sum(${sales.takaCharged}), 0)::float`,
    })
    .from(sales)
    .where(and(inArray(sales.pumpId, ids), gte(sales.dispensedAt, monthStart)))
    .groupBy(sales.pumpId);

  const breakdown = new Map<string, { cnt: number; litres: number; taka: number }>();
  for (const r of perPumpRows) {
    breakdown.set(r.pumpId, { cnt: Number(r.cnt), litres: Number(r.litres), taka: Number(r.taka) });
  }

  return {
    pumps: ownerPumps.map((p) => ({ ...p, mtd: breakdown.get(p.id) ?? { cnt: 0, litres: 0, taka: 0 } })),
    totals: { cnt: Number(totalsRow.cnt), litres: Number(totalsRow.litres), taka: Number(totalsRow.taka) },
  };
}

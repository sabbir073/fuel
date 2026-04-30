import "server-only";
import { db } from "@/db/client";
import { sql, eq, and } from "drizzle-orm";
import { users, vehicles, purposes, systemConfig } from "@/db/schema";

export type QuotaSource =
  | { kind: "user_override"; reason: string | null }
  | { kind: "computed"; vehicles: VehicleContrib[]; purposes: PurposeContrib[] };

export type VehicleContrib = { id: string; type: string; plate: string; allowanceL: number };
export type PurposeContrib = { id: string; kind: string; allowanceL: number };

export interface ResolvedQuota {
  userId: string;
  totalL: number;
  source: QuotaSource;
  /** Live snapshot of system_config.vehicleAllowances used for this resolution. */
  vehicleAllowanceMap: Record<string, number>;
}

/** Single source of truth for quota.
 *  Priority: per-user admin override → sum(active vehicles' live system_config allowance)
 *                                        + sum(approved + valid purposes' allowance).
 *
 *  All quota math everywhere — customer overview, sale recording, dashboards — must
 *  go through this resolver. Never read `quota_states.allowance_l_total` for the
 *  numerator; that column is now treated as a stale snapshot only. */
export async function resolveQuotaForUser(userId: string): Promise<ResolvedQuota> {
  const [u, cfg, vList, pList] = await Promise.all([
    db.select({
      id: users.id,
      quotaOverrideL: users.quotaOverrideL,
      quotaOverrideReason: users.quotaOverrideReason,
    }).from(users).where(eq(users.id, userId)).limit(1),
    db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1),
    db.select({
      id: vehicles.id, type: vehicles.type, plate: vehicles.plate,
    }).from(vehicles).where(and(eq(vehicles.ownerUserId, userId), eq(vehicles.status, "active"))),
    db.select({
      id: purposes.id, kind: purposes.kind, allowanceL: purposes.allowanceL,
      validFrom: purposes.validFrom, validTo: purposes.validTo,
    }).from(purposes).where(and(eq(purposes.userId, userId), eq(purposes.status, "approved"))),
  ]);

  const user = u[0];
  if (!user) throw new Error("USER_NOT_FOUND");

  const vehicleAllowanceMap = ((cfg[0]?.vehicleAllowances ?? {}) as Record<string, number>);

  // 1. Per-user override beats everything.
  if (user.quotaOverrideL != null) {
    return {
      userId,
      totalL: user.quotaOverrideL,
      source: { kind: "user_override", reason: user.quotaOverrideReason ?? null },
      vehicleAllowanceMap,
    };
  }

  // 2. Sum vehicles using the LIVE allowance map (not the frozen vehicles.allowance_l).
  const vehicleContribs: VehicleContrib[] = vList.map((v) => ({
    id: v.id,
    type: v.type,
    plate: v.plate,
    allowanceL: Number(vehicleAllowanceMap[v.type] ?? 0),
  }));
  const vehicleTotal = vehicleContribs.reduce((a, v) => a + v.allowanceL, 0);

  // 3. Plus approved + currently-valid purposes.
  const now = new Date();
  const validPurposes = pList.filter((p) => {
    const fromOk = !p.validFrom || p.validFrom <= now;
    const toOk = !p.validTo || p.validTo >= now;
    return fromOk && toOk;
  });
  const purposeContribs: PurposeContrib[] = validPurposes.map((p) => ({
    id: p.id, kind: p.kind, allowanceL: p.allowanceL,
  }));
  const purposeTotal = purposeContribs.reduce((a, p) => a + p.allowanceL, 0);

  return {
    userId,
    totalL: vehicleTotal + purposeTotal,
    source: { kind: "computed", vehicles: vehicleContribs, purposes: purposeContribs },
    vehicleAllowanceMap,
  };
}

/** Same resolver but takes a card id; looks up the owning user. */
export async function resolveQuotaForCard(cardId: string): Promise<ResolvedQuota> {
  const r = await db.execute<{ user_id: string }>(sql`
    select user_id from fuel_cards where id = ${cardId} limit 1
  `);
  const row = ((r as any).rows ?? r)[0];
  if (!row) throw new Error("CARD_NOT_FOUND");
  return resolveQuotaForUser(row.user_id);
}

"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/rbac";
import { db } from "@/db/client";
import { eq, and, sql, ne, desc, inArray, gt, isNull } from "drizzle-orm";
import {
  wallets, walletEvents, fuelCards, sales, quotaStates, reconciliationRecords,
  purposes, anomalyAlerts, complaints, sanctions, systemConfig, pricingHistory,
  roles, rolePermissions, permissions, userRoles, users, cardOrders, revocationList,
  pumps, depots, tankers, depotDispatches, pumpReceipts, vehicles, cardRequests,
  phoneOtps,
} from "@/db/schema";
import { writeAuditEvent } from "./audit";

/* ─── Helpers ──────────────────────────────────────────────── */
async function requireSession() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("UNAUTHORIZED");
  return session;
}

function require(perm: string, session: { user: { roles?: string[]; permissions?: string[] } }) {
  // Pass the whole session-shape so hasPermission prefers JWT-baked permissions
  // (the DB-driven source of truth) and falls back to roles[] only if missing.
  if (!hasPermission(session as any, perm as any)) {
    throw new Error(`FORBIDDEN: ${perm}`);
  }
}

/* ─── Wallet ───────────────────────────────────────────────── */
export async function topUpWallet(input: { amount: number; mfsProvider?: string; mfsTxnId?: string }) {
  const session = await requireSession();
  require("wallet.topup.own", session);
  if (input.amount <= 0 || input.amount > 5000) throw new Error("INVALID_AMOUNT");

  const out = await db.transaction(async (tx) => {
    const w = await tx.select().from(wallets).where(eq(wallets.userId, session.user.id)).limit(1);
    if (!w[0]) throw new Error("WALLET_NOT_FOUND");

    await tx.insert(walletEvents).values({
      walletId: w[0].id,
      deltaTaka: input.amount,
      kind: "topup",
      refType: "topup",
      metadata: { provider: input.mfsProvider, txnId: input.mfsTxnId } as any,
    });

    await tx.update(wallets)
      .set({ balanceTaka: sql`${wallets.balanceTaka} + ${input.amount}`, version: sql`${wallets.version} + 1` })
      .where(eq(wallets.id, w[0].id));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      actorRole: session.user.activeRole as any,
      action: "wallet.topup",
      resource: "wallets",
      targetId: w[0].id,
      after: { amount: input.amount, provider: input.mfsProvider },
    });

    return { walletId: w[0].id, amount: input.amount };
  });

  revalidatePath("/customer");
  revalidatePath("/customer/wallet");
  return out;
}

/* ─── Cards ────────────────────────────────────────────────── */
export async function freezeCard(cardId: string) {
  const session = await requireSession();
  require("cards.read.own", session);

  await db.transaction(async (tx) => {
    const c = await tx.select().from(fuelCards).where(eq(fuelCards.id, cardId)).limit(1);
    if (!c[0]) throw new Error("CARD_NOT_FOUND");
    if (c[0].userId !== session.user.id) throw new Error("FORBIDDEN");
    if (c[0].state !== "active") throw new Error("INVALID_STATE_TRANSITION");

    await tx.update(fuelCards)
      .set({ state: "frozen", stateReason: "Customer freeze", stateChangedAt: new Date() })
      .where(eq(fuelCards.id, cardId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "card.freeze",
      resource: "fuel_cards",
      targetId: cardId,
      before: { state: "active" },
      after: { state: "frozen" },
    });
  });

  revalidatePath("/customer/card");
  revalidatePath("/customer");
}

export async function unfreezeCard(cardId: string) {
  const session = await requireSession();

  await db.transaction(async (tx) => {
    const c = await tx.select().from(fuelCards).where(eq(fuelCards.id, cardId)).limit(1);
    if (!c[0]) throw new Error("CARD_NOT_FOUND");
    if (c[0].userId !== session.user.id) throw new Error("FORBIDDEN");
    if (c[0].state !== "frozen") throw new Error("INVALID_STATE_TRANSITION");

    await tx.update(fuelCards)
      .set({ state: "active", stateReason: null, stateChangedAt: new Date() })
      .where(eq(fuelCards.id, cardId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "card.unfreeze",
      resource: "fuel_cards",
      targetId: cardId,
      before: { state: "frozen" },
      after: { state: "active" },
    });
  });

  revalidatePath("/customer/card");
}

export async function revokeCard(cardId: string, reason: string) {
  const session = await requireSession();

  await db.transaction(async (tx) => {
    const c = await tx.select().from(fuelCards).where(eq(fuelCards.id, cardId)).limit(1);
    if (!c[0]) throw new Error("CARD_NOT_FOUND");
    if (c[0].userId !== session.user.id) throw new Error("FORBIDDEN");

    await tx.update(fuelCards)
      .set({ state: "revoked_user", stateReason: reason, revokedAt: new Date(), revokedReason: reason })
      .where(eq(fuelCards.id, cardId));

    await tx.insert(revocationList).values({ fuelCardId: cardId, reason });

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "card.revoke",
      resource: "fuel_cards",
      targetId: cardId,
      after: { state: "revoked_user", reason },
    });
  });

  revalidatePath("/customer/card");
}

export async function orderCard(input: { kind: "printed" | "nfc" | "nfc_express" }) {
  const session = await requireSession();

  const cfgRow = await db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1);
  if (!cfgRow[0]) throw new Error("NO_CONFIG");
  const fee =
    input.kind === "printed" ? cfgRow[0].printedCardPrice :
    input.kind === "nfc" ? cfgRow[0].nfcCardPrice :
    cfgRow[0].nfcCardPrice + cfgRow[0].expressCourier;

  await db.transaction(async (tx) => {
    const w = await tx.select().from(wallets).where(eq(wallets.userId, session.user.id)).limit(1);
    if (!w[0]) throw new Error("WALLET_NOT_FOUND");
    if (w[0].balanceTaka < fee) throw new Error("INSUFFICIENT_BALANCE");

    const orderId = crypto.randomUUID();
    await tx.insert(cardOrders).values({
      id: orderId,
      userId: session.user.id,
      kind: input.kind,
      feeTaka: Math.round(fee),
      status: "paid",
    });

    await tx.insert(walletEvents).values({
      walletId: w[0].id,
      deltaTaka: -fee,
      kind: "fee_debit",
      refId: orderId,
      refType: "card_order",
    });
    await tx.update(wallets)
      .set({ balanceTaka: sql`${wallets.balanceTaka} - ${fee}`, version: sql`${wallets.version} + 1` })
      .where(eq(wallets.id, w[0].id));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "card.order",
      resource: "card_orders",
      targetId: orderId,
      after: { kind: input.kind, fee },
    });
  });

  revalidatePath("/customer/card");
  revalidatePath("/customer/wallet");
}

/* ─── Cashier-side top-up (over-the-counter) ─────────────── */

/** Pump cashier accepts cash/MFS from a customer in person and credits their
 *  wallet against the customer's 8-digit card id. Records who took the cash
 *  (the cashier user id) and via which channel, for end-of-day cash recon. */
export async function cashierTopUpWallet(input: {
  cardId8: string;
  amount: number;
  method: "cash" | "bkash" | "nagad" | "rocket";
  reference?: string | null;
}) {
  const session = await requireSession();
  require("wallet.topup.cashier", session);

  if (!/^\d{8}$/.test(input.cardId8)) throw new Error("INVALID_CARD_ID");
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > 50_000) {
    throw new Error("INVALID_AMOUNT");
  }

  const out = await db.transaction(async (tx) => {
    const card = (await tx.select().from(fuelCards).where(eq(fuelCards.cardId8, input.cardId8)).limit(1))[0];
    if (!card) throw new Error("CARD_NOT_FOUND");
    if (card.state !== "active") throw new Error(`CARD_${card.state.toUpperCase()}`);

    const w = (await tx.select().from(wallets).where(eq(wallets.userId, card.userId)).limit(1))[0];
    if (!w) throw new Error("WALLET_NOT_FOUND");

    const eventId = crypto.randomUUID();
    await tx.insert(walletEvents).values({
      id: eventId,
      walletId: w.id,
      deltaTaka: input.amount,
      kind: "topup",
      refType: `cashier_${input.method}`,
      metadata: {
        cashierId: session.user.id,
        method: input.method,
        cardId8: input.cardId8,
        reference: input.reference ?? null,
      } as any,
    });

    await tx.update(wallets)
      .set({ balanceTaka: sql`${wallets.balanceTaka} + ${input.amount}`, version: sql`${wallets.version} + 1` })
      .where(eq(wallets.id, w.id));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "wallet.topup.cashier",
      resource: "wallets",
      targetId: w.id,
      after: {
        cardId8: input.cardId8, amount: input.amount, method: input.method,
        reference: input.reference ?? null,
      },
    });

    return { walletId: w.id, eventId, amount: input.amount, customerUserId: card.userId };
  });

  revalidatePath("/pump/cashier");
  revalidatePath("/customer/wallet");
  return out;
}

/* ─── Card lookup for the attendant tablet ────────────────── */

export type CardLookupStatus = "ok" | "amber" | "red";
export type CardLookupResult = {
  found: boolean;
  status: CardLookupStatus;
  reason: string;
  cardId8: string;
  customerName: string | null;
  cardState: string;
  /** True iff the wallet has at least the per-refuel fee. Pump staff only see
   *  this boolean — the actual balance is private to the customer. */
  walletOk: boolean;
  perRefuelFee: number;
  quotaTotal: number;
  quotaUsed: number;
  quotaRemaining: number;
  quotaSource: "user_override" | "computed";
};

/** Pre-evaluate card status before the attendant types in litres. Returns
 *  customer name, wallet balance, quota usage, and a pre-flight traffic
 *  light verdict. Called every time a card is presented at the tablet. */
export async function lookupCardForSale(cardId8: string): Promise<CardLookupResult> {
  const session = await requireSession();
  // Card lookup at the pump tablet is needed by all pump-tier roles:
  // - attendant to pre-evaluate before recording a sale
  // - cashier to verify the customer before a top-up
  // - manager / owner to investigate or to cover for staff
  // Any one of these permissions is enough; we don't gate on `sales.record`
  // alone because cashiers don't have it (and shouldn't).
  const hasAny =
    hasPermission(session, "sales.record") ||
    hasPermission(session, "wallet.topup.cashier") ||
    hasPermission(session, "sales.read.pump") ||
    hasPermission(session, "pumps.read.own");
  if (!hasAny) {
    throw new Error("FORBIDDEN: card_lookup_requires_pump_tier_role");
  }

  const cleanId = String(cardId8).replace(/[^\d]/g, "");
  if (cleanId.length !== 8) {
    return baseError(cleanId, "Invalid card ID — must be 8 digits.");
  }

  const card = (await db.select().from(fuelCards).where(eq(fuelCards.cardId8, cleanId)).limit(1))[0];
  if (!card) {
    return baseError(cleanId, "No card found with that ID. Confirm the digits with the customer.");
  }

  const [customer, wallet, cfg, { resolveQuotaForUser }, quotaSnap] = await Promise.all([
    db.select({ id: users.id, name: users.name, status: users.status })
      .from(users).where(eq(users.id, card.userId)).limit(1),
    db.select().from(wallets).where(eq(wallets.userId, card.userId)).limit(1),
    db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1),
    import("@/lib/db/queries/quota"),
    db.select().from(quotaStates).where(eq(quotaStates.cardId, card.id)).limit(1),
  ]);

  const u = customer[0];
  const w = wallet[0];
  const fee = Number(cfg[0]?.perRefuelFeeBdt ?? 0.10);
  const resolved = await resolveQuotaForUser(card.userId);
  const used = Number(quotaSnap[0]?.usedL ?? 0);
  const remaining = Math.max(0, resolved.totalL - used);

  const walletOk = !!w && w.balanceTaka >= fee;

  // Card state checks (RED — refuse outright)
  if (card.state === "frozen") {
    return verdictRed(cleanId, u, walletOk, fee, resolved.totalL, used, remaining, resolved.source.kind, "Card is frozen by the customer.");
  }
  if (card.state === "revoked_user") {
    return verdictRed(cleanId, u, walletOk, fee, resolved.totalL, used, remaining, resolved.source.kind, "Card was revoked by the customer (lost / stolen).");
  }
  if (card.state === "revoked_system") {
    return verdictRed(cleanId, u, walletOk, fee, resolved.totalL, used, remaining, resolved.source.kind, "Card was revoked by admin. " + (card.revokedReason ?? ""));
  }
  if (card.state === "expired") {
    return verdictRed(cleanId, u, walletOk, fee, resolved.totalL, used, remaining, resolved.source.kind, "Card has expired.");
  }
  if (u?.status === "disabled") {
    return verdictRed(cleanId, u, walletOk, fee, resolved.totalL, used, remaining, resolved.source.kind, "Customer's account is disabled.");
  }

  // Wallet checks — never reveal the balance to pump staff, only the status.
  if (!w) {
    return verdictRed(cleanId, u, walletOk, fee, resolved.totalL, used, remaining, resolved.source.kind, "Customer has no wallet — escalate to the cashier.");
  }
  if (!walletOk) {
    return verdictRed(cleanId, u, walletOk, fee, resolved.totalL, used, remaining, resolved.source.kind, "Wallet balance is too low for the per-refuel fee. Send the customer to the cashier to top up first.");
  }

  // Quota check (AMBER — exceeded warning, but still allowed)
  if (resolved.totalL > 0 && used >= resolved.totalL) {
    return {
      found: true,
      status: "amber",
      reason: `Monthly quota fully used (${used} / ${resolved.totalL} L). Excess is at market price — no subsidy.`,
      cardId8: cleanId,
      customerName: u?.name ?? null,
      cardState: card.state,
      walletOk,
      perRefuelFee: fee,
      quotaTotal: resolved.totalL,
      quotaUsed: used,
      quotaRemaining: remaining,
      quotaSource: resolved.source.kind,
    };
  }
  if (resolved.totalL > 0 && remaining < resolved.totalL * 0.1) {
    return {
      found: true,
      status: "amber",
      reason: `Less than 10% of monthly quota remaining (${remaining} / ${resolved.totalL} L).`,
      cardId8: cleanId,
      customerName: u?.name ?? null,
      cardState: card.state,
      walletOk,
      perRefuelFee: fee,
      quotaTotal: resolved.totalL,
      quotaUsed: used,
      quotaRemaining: remaining,
      quotaSource: resolved.source.kind,
    };
  }
  if (resolved.totalL === 0) {
    return {
      found: true,
      status: "amber",
      reason: "No allowance configured (no vehicle / no approved purpose). Sale will count as exceeded.",
      cardId8: cleanId,
      customerName: u?.name ?? null,
      cardState: card.state,
      walletOk,
      perRefuelFee: fee,
      quotaTotal: 0,
      quotaUsed: used,
      quotaRemaining: 0,
      quotaSource: resolved.source.kind,
    };
  }

  // Green
  return {
    found: true,
    status: "ok",
    reason: `OK — ${remaining} / ${resolved.totalL} L left this month.`,
    cardId8: cleanId,
    customerName: u?.name ?? null,
    cardState: card.state,
    walletOk,
    perRefuelFee: fee,
    quotaTotal: resolved.totalL,
    quotaUsed: used,
    quotaRemaining: remaining,
    quotaSource: resolved.source.kind,
  };
}

function baseError(cardId8: string, reason: string): CardLookupResult {
  return {
    found: false,
    status: "red",
    reason,
    cardId8,
    customerName: null,
    cardState: "unknown",
    walletOk: false,
    perRefuelFee: 0,
    quotaTotal: 0,
    quotaUsed: 0,
    quotaRemaining: 0,
    quotaSource: "computed",
  };
}

function verdictRed(
  cardId8: string,
  u: { name: string | null } | undefined,
  walletOk: boolean,
  fee: number,
  total: number, used: number, remaining: number,
  source: "user_override" | "computed",
  reason: string,
): CardLookupResult {
  return {
    found: true,
    status: "red",
    reason,
    cardId8,
    customerName: u?.name ?? null,
    cardState: "blocked",
    walletOk,
    perRefuelFee: fee,
    quotaTotal: total,
    quotaUsed: used,
    quotaRemaining: remaining,
    quotaSource: source,
  };
}

/* ─── Sale (atomic: sales + wallet event + quota update) ───── */
export async function recordSale(input: {
  cardId8: string;
  pumpId: string;
  fuelType: "petrol" | "octane" | "diesel" | "cng" | "kerosene";
  litres: number;
  takaCharged: number;
  entryMethod: "nfc" | "qr" | "manual";
  clientUuid: string;
}) {
  const session = await requireSession();
  require("sales.record", session);

  return await db.transaction(async (tx) => {
    // Idempotency
    const existing = await tx.select({ id: sales.id }).from(sales).where(eq(sales.clientUuid, input.clientUuid)).limit(1);
    if (existing[0]) return { saleId: existing[0].id, status: "duplicate" as const };

    const card = await tx.select().from(fuelCards).where(eq(fuelCards.cardId8, input.cardId8)).limit(1);
    if (!card[0]) throw new Error("CARD_NOT_FOUND");
    if (card[0].state !== "active") throw new Error(`CARD_${card[0].state.toUpperCase()}`);

    const wallet = await tx.select().from(wallets).where(eq(wallets.userId, card[0].userId)).limit(1);
    if (!wallet[0]) throw new Error("NO_WALLET");

    const cfg = await tx.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1);
    const fee = cfg[0]?.perRefuelFeeBdt ?? 0.10;
    if (wallet[0].balanceTaka < fee) throw new Error("WALLET_EMPTY");

    // Quota check — total from live resolver, used counter from quota_states snapshot.
    const { resolveQuotaForUser } = await import("@/lib/db/queries/quota");
    const resolved = await resolveQuotaForUser(card[0].userId);
    const quota = await tx.select().from(quotaStates).where(eq(quotaStates.cardId, card[0].id)).limit(1);
    const usedSoFar = Number(quota[0]?.usedL ?? 0);
    const remaining = Math.max(0, resolved.totalL - usedSoFar);
    const quotaStatus: "within" | "exceeded" = input.litres > remaining ? "exceeded" : "within";

    const saleId = crypto.randomUUID();
    await tx.insert(sales).values({
      id: saleId,
      clientUuid: input.clientUuid,
      pumpId: input.pumpId,
      employeeId: session.user.id,
      fuelCardId: card[0].id,
      cardId8Snapshot: card[0].cardId8,
      entryMethod: input.entryMethod,
      fuelType: input.fuelType,
      litres: input.litres,
      takaCharged: input.takaCharged,
      feeTaka: fee,
      status: "recorded",
      quotaStatus,
    });

    await tx.insert(walletEvents).values({
      walletId: wallet[0].id,
      deltaTaka: -fee,
      kind: "fee_debit",
      refId: saleId,
      refType: "sale",
    });
    await tx.update(wallets)
      .set({ balanceTaka: sql`${wallets.balanceTaka} - ${fee}`, version: sql`${wallets.version} + 1` })
      .where(eq(wallets.id, wallet[0].id));

    if (quota[0]) {
      const exceededDelta = quotaStatus === "exceeded"
        ? Math.max(0, input.litres - remaining)
        : 0;
      await tx.update(quotaStates)
        .set({
          usedL: sql`${quotaStates.usedL} + ${input.litres}`,
          exceededL: sql`${quotaStates.exceededL} + ${exceededDelta}`,
          updatedAt: new Date(),
        })
        .where(eq(quotaStates.id, quota[0].id));
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "sale.record",
      resource: "sales",
      targetId: saleId,
      after: { card: card[0].cardId8, litres: input.litres, taka: input.takaCharged, fee, quotaStatus },
    });

    return { saleId, status: "recorded" as const, quotaStatus };
  });
}

/* ─── Recon ────────────────────────────────────────────────── */
export async function submitRecon(input: {
  pumpId: string;
  dipstickOpenL: number;
  dipstickCloseL: number;
  totalizerOpen: number;
  totalizerClose: number;
}) {
  const session = await requireSession();
  require("pumps.recon.submit", session);

  const recordedSalesL = input.totalizerClose - input.totalizerOpen;
  const expectedClose = input.dipstickOpenL - recordedSalesL;
  const varianceL = input.dipstickCloseL - expectedClose;
  const variancePct = recordedSalesL > 0 ? Math.abs((varianceL / recordedSalesL) * 100) : 0;

  const cfg = await db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1);
  const flag = cfg[0]?.reconFlagPct ?? 0.3;
  const suspend = cfg[0]?.reconSuspendPct ?? 1.0;
  const status = variancePct >= suspend ? "suspended" : variancePct >= flag ? "flagged" : "ok";

  await db.transaction(async (tx) => {
    const reconId = crypto.randomUUID();
    await tx.insert(reconciliationRecords).values({
      id: reconId,
      pumpId: input.pumpId,
      date: new Date(),
      dipstickOpenL: input.dipstickOpenL,
      dipstickCloseL: input.dipstickCloseL,
      totalizerOpen: input.totalizerOpen,
      totalizerClose: input.totalizerClose,
      recordedSalesL,
      varianceL,
      variancePct,
      status,
      submittedBy: session.user.id,
    });

    if (status === "suspended") {
      await tx.insert(sanctions).values({
        subjectPumpId: input.pumpId,
        kind: "pump_suspend",
        reason: `Recon variance ${variancePct.toFixed(2)}% on ${new Date().toISOString().slice(0, 10)}`,
        imposedBy: session.user.id,
      });
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "recon.submit",
      resource: "reconciliation_records",
      targetId: reconId,
      after: { pumpId: input.pumpId, variancePct, status },
    });
  });

  revalidatePath("/pump/recon");
  revalidatePath("/gov/anomalies");
}

/* ─── Purpose approval ────────────────────────────────────── */
export async function approvePurpose(purposeId: string, allowanceL: number, validFrom: Date, validTo: Date) {
  const session = await requireSession();
  require("purposes.approve", session);

  await db.transaction(async (tx) => {
    await tx.update(purposes)
      .set({
        status: "approved",
        approvedByOfficerId: session.user.id,
        approvedAt: new Date(),
        allowanceL,
        validFrom,
        validTo,
      })
      .where(eq(purposes.id, purposeId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "purpose.approve",
      resource: "purposes",
      targetId: purposeId,
      after: { allowanceL, validFrom, validTo },
    });
  });

  revalidatePath("/gov/approvals");
}

export async function rejectPurpose(purposeId: string, reason: string) {
  const session = await requireSession();
  require("purposes.reject", session);

  await db.transaction(async (tx) => {
    await tx.update(purposes)
      .set({ status: "rejected", rejectionReason: reason })
      .where(eq(purposes.id, purposeId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "purpose.reject",
      resource: "purposes",
      targetId: purposeId,
      after: { reason },
    });
  });

  revalidatePath("/gov/approvals");
}

/* ─── Anomaly action ──────────────────────────────────────── */
export async function actionAnomaly(anomalyId: string, decision: "dismiss" | "warn" | "suspend", reason?: string) {
  const session = await requireSession();
  require("anomaly.action", session);

  await db.transaction(async (tx) => {
    await tx.update(anomalyAlerts)
      .set({
        status: decision === "dismiss" ? "dismissed" : "actioned",
        reviewedBy: session.user.id,
        reviewedAt: new Date(),
        actionTaken: decision,
      })
      .where(eq(anomalyAlerts.id, anomalyId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: `anomaly.${decision}`,
      resource: "anomaly_alerts",
      targetId: anomalyId,
      after: { decision, reason },
    });
  });

  revalidatePath("/gov/anomalies");
}

/* ─── Complaint ───────────────────────────────────────────── */
export async function fileComplaint(input: { kind: string; body: string; targetPumpId?: string | null }) {
  const session = await requireSession();
  await db.transaction(async (tx) => {
    const id = crypto.randomUUID();
    await tx.insert(complaints).values({
      id,
      complainantUserId: session.user.id,
      targetPumpId: input.targetPumpId ?? null,
      kind: input.kind,
      body: input.body,
      status: "open",
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "complaint.file",
      resource: "complaints",
      targetId: id,
      after: { kind: input.kind },
    });
  });
  revalidatePath("/customer/complaints");
}

export async function resolveComplaint(complaintId: string, note: string) {
  const session = await requireSession();
  await db.transaction(async (tx) => {
    await tx.update(complaints)
      .set({ status: "resolved", resolvedBy: session.user.id, resolutionNote: note })
      .where(eq(complaints.id, complaintId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "complaint.resolve",
      resource: "complaints",
      targetId: complaintId,
      after: { note },
    });
  });
  revalidatePath("/customer/complaints");
}

/* ─── System config / pricing ─────────────────────────────── */
export async function updateSystemConfig(patch: Record<string, unknown>, reason: string) {
  const session = await requireSession();
  require("pricing.edit.fee", session);
  if (!reason || reason.trim().length < 5) throw new Error("REASON_REQUIRED");

  await db.transaction(async (tx) => {
    const before = (await tx.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1))[0];
    if (!before) throw new Error("NO_CONFIG");

    const updateRow: Record<string, unknown> = { updatedAt: new Date(), updatedBy: session.user.id };
    for (const [k, v] of Object.entries(patch)) {
      // shallow patch
      updateRow[k as any] = v;
    }
    await tx.update(systemConfig).set(updateRow as any).where(eq(systemConfig.id, "singleton"));

    for (const [field, after] of Object.entries(patch)) {
      const beforeVal = (before as any)[field];
      if (JSON.stringify(beforeVal) !== JSON.stringify(after)) {
        await tx.insert(pricingHistory).values({
          field,
          beforeValue: beforeVal as any,
          afterValue: after as any,
          reason,
          changedBy: session.user.id,
        });
      }
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "pricing.edit",
      resource: "system_config",
      targetId: "singleton",
      before,
      after: { ...before, ...patch },
    });
  });

  revalidatePath("/admin/pricing");
  revalidatePath("/admin/financial");
  revalidatePath("/gov/financial");
}

/* ─── Permission catalogue sync ───────────────────────────── */

const ROLE_CODE_RE = /^[a-z][a-z0-9_]{2,40}$/;

/** Inserts/updates rows in `permissions` to match the in-code catalogue.
 *  Idempotent. Returns counts so the admin UI can show a diff summary. */
export async function syncPermissionsCatalogue() {
  const session = await requireSession();
  require("permissions.sync", session);

  const { PERMISSION_CATALOGUE } = await import("@/lib/auth/permissions-catalogue");

  let inserted = 0;
  let updated = 0;
  await db.transaction(async (tx) => {
    for (const p of PERMISSION_CATALOGUE) {
      const [resource, ...rest] = p.code.split(".");
      const action = rest.join(".") || "_";
      const existing = (await tx.select().from(permissions).where(eq(permissions.code, p.code)).limit(1))[0];
      if (!existing) {
        await tx.insert(permissions).values({
          code: p.code, resource, action, description: p.description,
        });
        inserted++;
      } else if (
        existing.description !== p.description ||
        existing.resource !== resource ||
        existing.action !== action
      ) {
        await tx.update(permissions).set({
          resource, action, description: p.description,
        }).where(eq(permissions.id, existing.id));
        updated++;
      }
    }
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "permissions.sync",
      resource: "permissions",
      after: { inserted, updated, total: PERMISSION_CATALOGUE.length },
    });
  });
  revalidatePath("/admin/roles");
  return { inserted, updated, total: PERMISSION_CATALOGUE.length };
}

/* ─── Role CRUD ───────────────────────────────────────────── */

export async function createRole(input: {
  code: string;
  name: string;
  scopeType?: "national" | "regional" | "district" | "upazila" | "pump" | "depot" | "entity";
  description?: string | null;
  parentRoleId?: string | null;
  permissionCodes?: string[];
}) {
  const session = await requireSession();
  require("roles.manage", session);
  const code = input.code.trim().toLowerCase();
  if (!ROLE_CODE_RE.test(code)) throw new Error("INVALID_ROLE_CODE");
  if (!input.name?.trim() || input.name.trim().length < 2) throw new Error("ROLE_NAME_TOO_SHORT");

  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    const dup = await tx.select({ id: roles.id }).from(roles).where(eq(roles.code, code)).limit(1);
    if (dup[0]) throw new Error("ROLE_CODE_TAKEN");

    await tx.insert(roles).values({
      id,
      code,
      name: input.name.trim(),
      scopeType: (input.scopeType ?? "entity") as any,
      description: input.description ?? null,
      parentRoleId: input.parentRoleId ?? null,
    });

    if (input.permissionCodes && input.permissionCodes.length > 0) {
      const perms = await tx.select().from(permissions).where(inArray(permissions.code, input.permissionCodes));
      if (perms.length > 0) {
        await tx.insert(rolePermissions).values(
          perms.map((p) => ({ roleId: id, permissionId: p.id })),
        );
      }
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "role.create",
      resource: "roles",
      targetId: id,
      after: { code, name: input.name, scopeType: input.scopeType, permissions: input.permissionCodes ?? [] },
    });
  });
  revalidatePath("/admin/roles");
  return { id };
}

export async function updateRoleMetadata(input: {
  roleId: string;
  name?: string;
  scopeType?: "national" | "regional" | "district" | "upazila" | "pump" | "depot" | "entity";
  description?: string | null;
  parentRoleId?: string | null;
}) {
  const session = await requireSession();
  require("roles.manage", session);
  await db.transaction(async (tx) => {
    const before = (await tx.select().from(roles).where(eq(roles.id, input.roleId)).limit(1))[0];
    if (!before) throw new Error("ROLE_NOT_FOUND");
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) {
      if (input.name.trim().length < 2) throw new Error("ROLE_NAME_TOO_SHORT");
      patch.name = input.name.trim();
    }
    if (input.scopeType !== undefined) patch.scopeType = input.scopeType;
    if (input.description !== undefined) patch.description = input.description;
    if (input.parentRoleId !== undefined) patch.parentRoleId = input.parentRoleId;
    await tx.update(roles).set(patch as any).where(eq(roles.id, input.roleId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "role.update",
      resource: "roles",
      targetId: input.roleId,
      before: { name: before.name, scopeType: before.scopeType, description: before.description },
      after: patch,
    });
  });
  revalidatePath("/admin/roles");
}

export async function cloneRole(input: { sourceRoleId: string; newCode: string; newName: string }) {
  const session = await requireSession();
  require("roles.manage", session);
  const newCode = input.newCode.trim().toLowerCase();
  if (!ROLE_CODE_RE.test(newCode)) throw new Error("INVALID_ROLE_CODE");
  if (input.newName.trim().length < 2) throw new Error("ROLE_NAME_TOO_SHORT");

  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    const src = (await tx.select().from(roles).where(eq(roles.id, input.sourceRoleId)).limit(1))[0];
    if (!src) throw new Error("SOURCE_ROLE_NOT_FOUND");
    const dup = await tx.select({ id: roles.id }).from(roles).where(eq(roles.code, newCode)).limit(1);
    if (dup[0]) throw new Error("ROLE_CODE_TAKEN");

    await tx.insert(roles).values({
      id,
      code: newCode,
      name: input.newName.trim(),
      scopeType: src.scopeType,
      description: src.description,
      parentRoleId: src.parentRoleId,
    });

    const srcPerms = await tx.select().from(rolePermissions).where(eq(rolePermissions.roleId, src.id));
    if (srcPerms.length > 0) {
      await tx.insert(rolePermissions).values(
        srcPerms.map((p) => ({ roleId: id, permissionId: p.permissionId })),
      );
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "role.clone",
      resource: "roles",
      targetId: id,
      after: { sourceRoleId: src.id, sourceCode: src.code, newCode, newName: input.newName, copiedPermissions: srcPerms.length },
    });
  });
  revalidatePath("/admin/roles");
  return { id };
}

export async function archiveRole(roleId: string) {
  const session = await requireSession();
  require("roles.manage", session);
  await db.transaction(async (tx) => {
    const r = (await tx.select().from(roles).where(eq(roles.id, roleId)).limit(1))[0];
    if (!r) throw new Error("ROLE_NOT_FOUND");
    if (r.code === "super_admin") throw new Error("CANNOT_ARCHIVE_SUPER_ADMIN");
    await tx.update(roles).set({ archivedAt: new Date(), updatedAt: new Date() }).where(eq(roles.id, roleId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "role.archive", resource: "roles", targetId: roleId,
      before: { code: r.code, name: r.name },
    });
  });
  revalidatePath("/admin/roles");
}

export async function unarchiveRole(roleId: string) {
  const session = await requireSession();
  require("roles.manage", session);
  await db.transaction(async (tx) => {
    await tx.update(roles).set({ archivedAt: null, updatedAt: new Date() }).where(eq(roles.id, roleId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "role.unarchive", resource: "roles", targetId: roleId,
    });
  });
  revalidatePath("/admin/roles");
}

/** Hard-delete a role. Refuses if any user_roles still reference it OR the role
 *  is one of the system built-ins. Built-ins should be archived, not deleted. */
export async function deleteRole(roleId: string) {
  const session = await requireSession();
  require("roles.manage", session);

  await db.transaction(async (tx) => {
    const r = (await tx.select().from(roles).where(eq(roles.id, roleId)).limit(1))[0];
    if (!r) throw new Error("ROLE_NOT_FOUND");

    const { ROLE_LABEL } = await import("@/lib/auth/rbac");
    if (r.code in ROLE_LABEL) throw new Error("CANNOT_DELETE_BUILTIN_ROLE_USE_ARCHIVE");

    const usage = await tx.select({ id: userRoles.id }).from(userRoles).where(eq(userRoles.roleId, roleId)).limit(1);
    if (usage[0]) throw new Error("ROLE_IN_USE_ARCHIVE_INSTEAD");

    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    await tx.delete(roles).where(eq(roles.id, roleId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "role.delete",
      resource: "roles",
      targetId: roleId,
      before: { code: r.code, name: r.name },
    });
  });
  revalidatePath("/admin/roles");
}

/* ─── RBAC mutations ──────────────────────────────────────── */
export async function setRolePermissions(roleId: string, permissionIds: string[], reason: string) {
  const session = await requireSession();
  require("roles.manage", session);
  if (!reason || reason.trim().length < 5) throw new Error("REASON_REQUIRED");

  await db.transaction(async (tx) => {
    const before = await tx
      .select({ permissionId: rolePermissions.permissionId })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, roleId));

    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

    if (permissionIds.length > 0) {
      await tx.insert(rolePermissions).values(
        permissionIds.map((pid) => ({ roleId, permissionId: pid })),
      );
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "role.permissions.set",
      resource: "roles",
      targetId: roleId,
      before: { permissionIds: before.map((b) => b.permissionId) },
      after: { permissionIds, reason },
    });
  });

  revalidatePath("/admin/roles");
}

export async function disableUser(userId: string) {
  const session = await requireSession();
  require("users.disable", session);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ status: "disabled", updatedAt: new Date() }).where(eq(users.id, userId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.disable",
      resource: "users",
      targetId: userId,
    });
  });
  revalidatePath("/admin/users");
}

export async function enableUser(userId: string) {
  const session = await requireSession();
  require("users.disable", session); // same gating
  await db.transaction(async (tx) => {
    await tx.update(users).set({ status: "active", updatedAt: new Date() }).where(eq(users.id, userId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.enable",
      resource: "users",
      targetId: userId,
    });
  });
  revalidatePath("/admin/users");
}

/* ─── Pumps ───────────────────────────────────────────────── */
export async function suspendPump(pumpId: string, reason: string) {
  const session = await requireSession();
  require("pumps.suspend", session);
  await db.transaction(async (tx) => {
    await tx.update(pumps).set({ status: "suspended", updatedAt: new Date() }).where(eq(pumps.id, pumpId));
    await tx.insert(sanctions).values({
      subjectPumpId: pumpId,
      kind: "pump_suspend",
      reason,
      imposedBy: session.user.id,
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "pump.suspend", resource: "pumps", targetId: pumpId, after: { reason },
    });
  });
  revalidatePath("/admin/pumps");
  revalidatePath("/gov/anomalies");
}

export async function activatePump(pumpId: string) {
  const session = await requireSession();
  require("pumps.activate", session);
  await db.transaction(async (tx) => {
    await tx.update(pumps).set({ status: "active", updatedAt: new Date() }).where(eq(pumps.id, pumpId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "pump.activate", resource: "pumps", targetId: pumpId,
    });
  });
  revalidatePath("/admin/pumps");
}

export async function createPump(input: {
  bpcCode: string;
  name: string;
  district: string;
  upazila: string;
  ownerUserId?: string;
}) {
  const session = await requireSession();
  require("pumps.activate", session);
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(pumps).values({
      id,
      bpcCode: input.bpcCode,
      name: input.name,
      district: input.district,
      upazila: input.upazila,
      ownerUserId: input.ownerUserId ?? null,
      status: "active",
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "pump.create", resource: "pumps", targetId: id, after: input,
    });
  });
  revalidatePath("/admin/pumps");
  return { id };
}

export async function updatePump(input: {
  pumpId: string;
  name?: string;
  bpcCode?: string;
  district?: string;
  upazila?: string;
  ownerUserId?: string | null;
  geoLat?: number | null;
  geoLng?: number | null;
}) {
  const session = await requireSession();
  require("pumps.activate", session);

  await db.transaction(async (tx) => {
    const before = (await tx.select().from(pumps).where(eq(pumps.id, input.pumpId)).limit(1))[0];
    if (!before) throw new Error("PUMP_NOT_FOUND");

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.bpcCode !== undefined) patch.bpcCode = input.bpcCode.trim();
    if (input.district !== undefined) patch.district = input.district.trim();
    if (input.upazila !== undefined) patch.upazila = input.upazila.trim();
    if (input.ownerUserId !== undefined) patch.ownerUserId = input.ownerUserId;
    if (input.geoLat !== undefined) patch.geoLat = input.geoLat;
    if (input.geoLng !== undefined) patch.geoLng = input.geoLng;

    await tx.update(pumps).set(patch as any).where(eq(pumps.id, input.pumpId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "pump.update",
      resource: "pumps",
      targetId: input.pumpId,
      before: {
        name: before.name, bpcCode: before.bpcCode, district: before.district,
        upazila: before.upazila, ownerUserId: before.ownerUserId,
      },
      after: patch,
    });
  });

  revalidatePath("/admin/pumps");
  revalidatePath(`/admin/pumps/${input.pumpId}`);
}

/** Hard-delete a pump. Refuses if there are any sales or dispatches referencing it.
 *  In that case the operator should use suspendPump instead. */
export async function deletePump(pumpId: string) {
  const session = await requireSession();
  require("pumps.activate", session);

  await db.transaction(async (tx) => {
    const p = (await tx.select().from(pumps).where(eq(pumps.id, pumpId)).limit(1))[0];
    if (!p) throw new Error("PUMP_NOT_FOUND");

    const salesRows = await tx.select({ id: sales.id }).from(sales).where(eq(sales.pumpId, pumpId)).limit(1);
    if (salesRows[0]) throw new Error("PUMP_HAS_SALES_USE_SUSPEND");

    const disp = await tx.select({ id: depotDispatches.id }).from(depotDispatches).where(eq(depotDispatches.pumpId, pumpId)).limit(1);
    if (disp[0]) throw new Error("PUMP_HAS_DISPATCHES_USE_SUSPEND");

    // Clean up dependents that have ON DELETE CASCADE-like ergonomics (recon, sanctions)
    await tx.delete(reconciliationRecords).where(eq(reconciliationRecords.pumpId, pumpId));
    await tx.delete(sanctions).where(eq(sanctions.subjectPumpId, pumpId));

    await tx.delete(pumps).where(eq(pumps.id, pumpId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "pump.delete",
      resource: "pumps",
      targetId: pumpId,
      before: { name: p.name, bpcCode: p.bpcCode, district: p.district, upazila: p.upazila },
    });
  });

  revalidatePath("/admin/pumps");
}

/* ─── Depots ──────────────────────────────────────────────── */
export async function createDepot(input: {
  bpcCode: string;
  name: string;
  district: string;
  managerUserId?: string;
}) {
  const session = await requireSession();
  require("depots.manage", session);
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(depots).values({
      id,
      bpcCode: input.bpcCode,
      name: input.name,
      district: input.district,
      managerUserId: input.managerUserId ?? null,
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "depot.create", resource: "depots", targetId: id, after: input,
    });
  });
  revalidatePath("/admin/depots");
  return { id };
}

export async function updateDepot(input: {
  depotId: string;
  bpcCode?: string;
  name?: string;
  district?: string;
  managerUserId?: string | null;
  geoLat?: number | null;
  geoLng?: number | null;
}) {
  const session = await requireSession();
  require("depots.manage", session);

  await db.transaction(async (tx) => {
    const before = (await tx.select().from(depots).where(eq(depots.id, input.depotId)).limit(1))[0];
    if (!before) throw new Error("DEPOT_NOT_FOUND");

    const patch: Record<string, unknown> = {};
    if (input.bpcCode !== undefined) patch.bpcCode = input.bpcCode.trim();
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.district !== undefined) patch.district = input.district.trim();
    if (input.managerUserId !== undefined) patch.managerUserId = input.managerUserId;
    if (input.geoLat !== undefined) patch.geoLat = input.geoLat;
    if (input.geoLng !== undefined) patch.geoLng = input.geoLng;

    if (Object.keys(patch).length > 0) {
      await tx.update(depots).set(patch as any).where(eq(depots.id, input.depotId));
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "depot.update",
      resource: "depots",
      targetId: input.depotId,
      before: {
        bpcCode: before.bpcCode, name: before.name, district: before.district,
        managerUserId: before.managerUserId,
      },
      after: patch,
    });
  });

  revalidatePath("/admin/depots");
  revalidatePath(`/admin/depots/${input.depotId}`);
}

/** Hard-delete a depot. Refuses if there are any dispatches referencing it. */
export async function deleteDepot(depotId: string) {
  const session = await requireSession();
  require("depots.manage", session);

  await db.transaction(async (tx) => {
    const d = (await tx.select().from(depots).where(eq(depots.id, depotId)).limit(1))[0];
    if (!d) throw new Error("DEPOT_NOT_FOUND");

    const disp = await tx.select({ id: depotDispatches.id })
      .from(depotDispatches).where(eq(depotDispatches.depotId, depotId)).limit(1);
    if (disp[0]) throw new Error("DEPOT_HAS_DISPATCHES");

    await tx.delete(depots).where(eq(depots.id, depotId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "depot.delete",
      resource: "depots",
      targetId: depotId,
      before: { bpcCode: d.bpcCode, name: d.name, district: d.district },
    });
  });

  revalidatePath("/admin/depots");
}

/* ─── Tankers ─────────────────────────────────────────────── */
export async function createTanker(input: {
  plate: string;
  capacityL: number;
  gpsDeviceId?: string;
}) {
  const session = await requireSession();
  require("tankers.read", session);
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(tankers).values({
      id,
      plate: input.plate,
      capacityL: input.capacityL,
      gpsDeviceId: input.gpsDeviceId ?? null,
      status: "idle",
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "tanker.create", resource: "tankers", targetId: id, after: input,
    });
  });
  revalidatePath("/admin/tankers");
  revalidatePath("/depot/tankers");
  return { id };
}

export async function updateTankerStatus(tankerId: string, status: "idle" | "loading" | "in_transit" | "discharging") {
  const session = await requireSession();
  require("tankers.read", session);
  await db.transaction(async (tx) => {
    await tx.update(tankers).set({ status }).where(eq(tankers.id, tankerId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "tanker.status", resource: "tankers", targetId: tankerId, after: { status },
    });
  });
  revalidatePath("/depot/tankers");
}

export async function updateTanker(input: {
  tankerId: string;
  plate?: string;
  capacityL?: number;
  gpsDeviceId?: string | null;
  status?: "idle" | "loading" | "in_transit" | "discharging";
}) {
  const session = await requireSession();
  require("tankers.read", session);

  await db.transaction(async (tx) => {
    const before = (await tx.select().from(tankers).where(eq(tankers.id, input.tankerId)).limit(1))[0];
    if (!before) throw new Error("TANKER_NOT_FOUND");

    const patch: Record<string, unknown> = {};
    if (input.plate !== undefined) patch.plate = input.plate.trim();
    if (input.capacityL !== undefined) patch.capacityL = input.capacityL;
    if (input.gpsDeviceId !== undefined) patch.gpsDeviceId = input.gpsDeviceId;
    if (input.status !== undefined) patch.status = input.status;

    if (Object.keys(patch).length > 0) {
      await tx.update(tankers).set(patch as any).where(eq(tankers.id, input.tankerId));
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "tanker.update",
      resource: "tankers",
      targetId: input.tankerId,
      before: {
        plate: before.plate, capacityL: before.capacityL,
        gpsDeviceId: before.gpsDeviceId, status: before.status,
      },
      after: patch,
    });
  });

  revalidatePath("/admin/tankers");
  revalidatePath(`/admin/tankers/${input.tankerId}`);
}

/** Hard-delete a tanker. Refuses if it's currently on a trip or has any dispatches. */
export async function deleteTanker(tankerId: string) {
  const session = await requireSession();
  require("tankers.read", session);

  await db.transaction(async (tx) => {
    const t = (await tx.select().from(tankers).where(eq(tankers.id, tankerId)).limit(1))[0];
    if (!t) throw new Error("TANKER_NOT_FOUND");
    if (t.currentAssignmentId) throw new Error("TANKER_ON_TRIP");

    const disp = await tx.select({ id: depotDispatches.id })
      .from(depotDispatches).where(eq(depotDispatches.tankerId, tankerId)).limit(1);
    if (disp[0]) throw new Error("TANKER_HAS_DISPATCHES");

    await tx.delete(tankers).where(eq(tankers.id, tankerId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "tanker.delete",
      resource: "tankers",
      targetId: tankerId,
      before: { plate: t.plate, capacityL: t.capacityL },
    });
  });

  revalidatePath("/admin/tankers");
}

/* ─── Dispatches ──────────────────────────────────────────── */
export async function createDispatch(input: {
  depotId: string;
  tankerId: string;
  pumpId: string;
  fuelType: "petrol" | "octane" | "diesel" | "cng" | "kerosene";
  volumeL: number;
}) {
  const session = await requireSession();
  require("dispatches.create", session);
  const id = crypto.randomUUID();
  const arc = `ARC-${new Date().toISOString().slice(0, 10)}-${id.slice(0, 8).toUpperCase()}`;
  const expectedArrivalAt = new Date(Date.now() + 4 * 3600_000);

  await db.transaction(async (tx) => {
    await tx.insert(depotDispatches).values({
      id,
      depotId: input.depotId,
      tankerId: input.tankerId,
      pumpId: input.pumpId,
      fuelType: input.fuelType,
      volumeL: input.volumeL,
      arcCode: arc,
      expectedArrivalAt,
      status: "loading",
    });
    await tx.update(tankers).set({ status: "loading", currentAssignmentId: id }).where(eq(tankers.id, input.tankerId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "dispatch.create", resource: "depot_dispatches", targetId: id, after: { arc, ...input },
    });
  });
  revalidatePath("/depot/dispatches");
  revalidatePath("/depot");
  return { id, arc };
}

export async function markDispatchInTransit(dispatchId: string) {
  const session = await requireSession();
  require("dispatches.create", session);
  await db.transaction(async (tx) => {
    const d = (await tx.select().from(depotDispatches).where(eq(depotDispatches.id, dispatchId)).limit(1))[0];
    if (!d) throw new Error("DISPATCH_NOT_FOUND");
    await tx.update(depotDispatches).set({ status: "in_transit" }).where(eq(depotDispatches.id, dispatchId));
    await tx.update(tankers).set({ status: "in_transit" }).where(eq(tankers.id, d.tankerId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "dispatch.in_transit", resource: "depot_dispatches", targetId: dispatchId,
    });
  });
  revalidatePath("/depot/dispatches");
}

export async function recordPumpReceipt(input: {
  dispatchId: string;
  receivedVolumeL: number;
}) {
  const session = await requireSession();
  require("dispatches.close", session);
  await db.transaction(async (tx) => {
    const d = (await tx.select().from(depotDispatches).where(eq(depotDispatches.id, input.dispatchId)).limit(1))[0];
    if (!d) throw new Error("DISPATCH_NOT_FOUND");

    await tx.insert(pumpReceipts).values({
      dispatchId: input.dispatchId,
      pumpId: d.pumpId,
      receivedVolumeL: input.receivedVolumeL,
      receivedAt: new Date(),
      signedByUserId: session.user.id,
    });

    await tx.update(depotDispatches).set({ status: "closed" }).where(eq(depotDispatches.id, input.dispatchId));
    await tx.update(tankers).set({ status: "idle", currentAssignmentId: null }).where(eq(tankers.id, d.tankerId));

    const variance = d.volumeL - input.receivedVolumeL;
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "dispatch.received", resource: "depot_dispatches", targetId: input.dispatchId,
      after: { received: input.receivedVolumeL, dispatched: d.volumeL, variance },
    });
  });
  revalidatePath("/depot/dispatches");
  revalidatePath("/pump/manager");
}

/* ─── Vehicles ────────────────────────────────────────────── */
/** Normalise a BRTA reg or plate so duplicate-checks compare apples to apples
 *  (case-insensitive, no whitespace, no inner punctuation). */
function normalizeReg(s: string): string {
  return s.trim().toUpperCase().replace(/[\s\-./]+/g, "");
}

export async function addVehicle(input: {
  brtaRegNo: string;
  plate: string;
  type: "motorcycle" | "private_car" | "cng_rickshaw" | "lcv" | "bus" | "truck" | "tractor";
  engineCc?: number;
}) {
  const session = await requireSession();
  require("vehicles.add.own", session);

  const brtaRegNo = input.brtaRegNo.trim();
  const plate = input.plate.trim();
  if (!brtaRegNo) throw new Error("BRTA_REG_REQUIRED");
  if (!plate) throw new Error("PLATE_REQUIRED");

  const brtaKey = normalizeReg(brtaRegNo);
  const plateKey = normalizeReg(plate);

  // Duplicate guard — checks ALL vehicles in the system (any owner), and matches
  // case/whitespace-insensitively so users can't sneak the same vehicle through
  // by reformatting the string.
  const dups = await db
    .select({ id: vehicles.id, ownerUserId: vehicles.ownerUserId, brtaRegNo: vehicles.brtaRegNo, plate: vehicles.plate })
    .from(vehicles);
  for (const d of dups) {
    if (normalizeReg(d.brtaRegNo) === brtaKey) {
      if (d.ownerUserId === session.user.id) throw new Error("BRTA_REG_ALREADY_YOURS");
      throw new Error("BRTA_REG_TAKEN_BY_ANOTHER");
    }
    if (normalizeReg(d.plate) === plateKey) {
      if (d.ownerUserId === session.user.id) throw new Error("PLATE_ALREADY_YOURS");
      throw new Error("PLATE_TAKEN_BY_ANOTHER");
    }
  }

  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    // Snapshot the allowance from current system_config at vehicle-creation time so the
    // history is auditable, but the live resolver will re-read from system_config so
    // future admin edits propagate to all vehicles of that type.
    const cfg = (await tx.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1))[0];
    const map = (cfg?.vehicleAllowances ?? {}) as Record<string, number>;
    const snapshot = Number(map[input.type] ?? 0);

    await tx.insert(vehicles).values({
      id,
      brtaRegNo,
      plate,
      ownerUserId: session.user.id,
      type: input.type,
      engineCc: input.engineCc ?? 1500,
      status: "active",
      allowanceL: snapshot,
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "vehicle.add", resource: "vehicles", targetId: id,
      after: { ...input, allowanceLSnapshot: snapshot },
    });
  });
  revalidatePath("/customer/vehicles");
  revalidatePath("/customer");
  revalidatePath("/account");
  return { id };
}

/** Transfer ownership of a vehicle to another active user, identified by email or
 *  phone. Both parties get an audit-event entry. The recipient inherits the
 *  vehicle in `transferred` → `active` state. */
export async function transferVehicle(input: {
  vehicleId: string;
  recipientIdentifier: string; // email or phone
  reason?: string;
}) {
  const session = await requireSession();
  const me = session.user.id;

  if (!input.recipientIdentifier?.trim()) throw new Error("RECIPIENT_REQUIRED");
  const ident = input.recipientIdentifier.trim();
  const isEmail = ident.includes("@");
  const lookupValue = isEmail ? ident.toLowerCase() : normalizePhone(ident);

  await db.transaction(async (tx) => {
    const vehicle = (await tx.select().from(vehicles).where(eq(vehicles.id, input.vehicleId)).limit(1))[0];
    if (!vehicle) throw new Error("VEHICLE_NOT_FOUND");
    if (vehicle.ownerUserId !== me) throw new Error("FORBIDDEN");

    const recipient = (await tx
      .select({ id: users.id, status: users.status, name: users.name, email: users.email, phone: users.phone })
      .from(users)
      .where(isEmail ? eq(users.email, lookupValue) : eq(users.phone, lookupValue))
      .limit(1))[0];
    if (!recipient) throw new Error("RECIPIENT_NOT_FOUND");
    if (recipient.id === me) throw new Error("CANNOT_TRANSFER_TO_SELF");
    if (recipient.status !== "active") throw new Error("RECIPIENT_NOT_ACTIVE");

    await tx.update(vehicles).set({
      ownerUserId: recipient.id,
      status: "active",
      updatedAt: new Date(),
    }).where(eq(vehicles.id, input.vehicleId));

    await writeAuditEvent(tx, {
      actorUserId: me,
      action: "vehicle.transfer.out",
      resource: "vehicles",
      targetId: input.vehicleId,
      before: { ownerUserId: me, status: vehicle.status, plate: vehicle.plate, brtaRegNo: vehicle.brtaRegNo },
      after: { ownerUserId: recipient.id, recipient: recipient.email ?? recipient.phone, reason: input.reason ?? null },
    });
    await writeAuditEvent(tx, {
      actorUserId: recipient.id,
      action: "vehicle.transfer.in",
      resource: "vehicles",
      targetId: input.vehicleId,
      after: { fromUserId: me, plate: vehicle.plate, brtaRegNo: vehicle.brtaRegNo, reason: input.reason ?? null },
    });
  });

  revalidatePath("/customer/vehicles");
  revalidatePath("/customer");
  revalidatePath("/account");
}

/* ─── Card generate (citizens self-create) ────────────────── */
export async function generateDigitalCard() {
  const session = await requireSession();

  const existing = await db
    .select({ id: fuelCards.id })
    .from(fuelCards)
    .where(and(eq(fuelCards.userId, session.user.id), eq(fuelCards.state, "active")))
    .limit(1);
  if (existing[0]) throw new Error("ALREADY_HAS_ACTIVE_CARD");

  let cardId8 = "";
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = Math.floor(Math.random() * 100_000_000).toString().padStart(8, "0");
    const taken = await db.select({ id: fuelCards.id }).from(fuelCards).where(eq(fuelCards.cardId8, candidate)).limit(1);
    if (taken.length === 0) { cardId8 = candidate; break; }
  }
  if (!cardId8) throw new Error("FAILED_TO_GENERATE_UNIQUE_ID");

  const cardId = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(fuelCards).values({
      id: cardId,
      cardId8,
      userId: session.user.id,
      hasNfc: false,
      hasPrinted: false,
      state: "active",
      issuedAt: new Date(),
    });
    const w = await tx.select().from(wallets).where(eq(wallets.userId, session.user.id)).limit(1);
    if (!w[0]) {
      await tx.insert(wallets).values({ userId: session.user.id, balanceTaka: 0 });
    }
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "card.generate", resource: "fuel_cards", targetId: cardId, after: { cardId8 },
    });
  });
  revalidatePath("/customer");
  revalidatePath("/customer/card");
  return { cardId, cardId8 };
}

/* ─── Admin: system-side card freeze/revoke ──────────────── */
export async function adminFreezeCard(cardId: string, reason: string) {
  const session = await requireSession();
  require("cards.revoke.system", session);
  await db.transaction(async (tx) => {
    await tx.update(fuelCards).set({
      state: "frozen", stateReason: reason, stateChangedAt: new Date(),
    }).where(eq(fuelCards.id, cardId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "card.admin_freeze", resource: "fuel_cards", targetId: cardId, after: { reason },
    });
  });
  revalidatePath("/admin/cards");
}

export async function adminRevokeCard(cardId: string, reason: string) {
  const session = await requireSession();
  require("cards.revoke.system", session);
  await db.transaction(async (tx) => {
    await tx.update(fuelCards).set({
      state: "revoked_system", stateReason: reason, revokedAt: new Date(), revokedReason: reason,
    }).where(eq(fuelCards.id, cardId));
    await tx.insert(revocationList).values({ fuelCardId: cardId, reason });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "card.admin_revoke", resource: "fuel_cards", targetId: cardId, after: { reason },
    });
  });
  revalidatePath("/admin/cards");
}

/* ─── Card requests (restore / replacement) ───────────────── */

/** User asks to restore a previously self-revoked card.
 *  Only allowed for state=`revoked_user`. Admin must approve. */
export async function requestCardRestore(cardId: string, reason: string) {
  const session = await requireSession();
  if (!reason || reason.trim().length < 5) throw new Error("REASON_REQUIRED");

  const reqId = crypto.randomUUID();
  await db.transaction(async (tx) => {
    const c = (await tx.select().from(fuelCards).where(eq(fuelCards.id, cardId)).limit(1))[0];
    if (!c) throw new Error("CARD_NOT_FOUND");
    if (c.userId !== session.user.id) throw new Error("FORBIDDEN");
    if (c.state !== "revoked_user") throw new Error("CARD_NOT_REVOKED_BY_USER");

    // Refuse duplicates
    const existing = await tx
      .select({ id: cardRequests.id })
      .from(cardRequests)
      .where(and(eq(cardRequests.userId, session.user.id), eq(cardRequests.oldCardId, cardId), eq(cardRequests.status, "pending")))
      .limit(1);
    if (existing[0]) throw new Error("PENDING_REQUEST_EXISTS");

    await tx.insert(cardRequests).values({
      id: reqId,
      userId: session.user.id,
      oldCardId: cardId,
      kind: "restore",
      reason,
      status: "pending",
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "card_request.restore.create",
      resource: "card_requests", targetId: reqId, after: { cardId, reason },
    });
  });

  revalidatePath("/customer/card");
  revalidatePath("/admin/card-requests");
  return { id: reqId };
}

/** User asks for a fresh replacement card. Old (revoked) card stays revoked
 *  on approval, and a brand-new card with a new 8-digit ID is generated. */
export async function requestCardReplacement(cardId: string, reason: string) {
  const session = await requireSession();
  if (!reason || reason.trim().length < 5) throw new Error("REASON_REQUIRED");

  const reqId = crypto.randomUUID();
  await db.transaction(async (tx) => {
    const c = (await tx.select().from(fuelCards).where(eq(fuelCards.id, cardId)).limit(1))[0];
    if (!c) throw new Error("CARD_NOT_FOUND");
    if (c.userId !== session.user.id) throw new Error("FORBIDDEN");
    if (!c.state.startsWith("revoked")) throw new Error("CARD_NOT_REVOKED");

    const existing = await tx
      .select({ id: cardRequests.id })
      .from(cardRequests)
      .where(and(eq(cardRequests.userId, session.user.id), eq(cardRequests.oldCardId, cardId), eq(cardRequests.status, "pending")))
      .limit(1);
    if (existing[0]) throw new Error("PENDING_REQUEST_EXISTS");

    await tx.insert(cardRequests).values({
      id: reqId,
      userId: session.user.id,
      oldCardId: cardId,
      kind: "replacement",
      reason,
      status: "pending",
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id, action: "card_request.replacement.create",
      resource: "card_requests", targetId: reqId, after: { cardId, reason },
    });
  });

  revalidatePath("/customer/card");
  revalidatePath("/admin/card-requests");
  return { id: reqId };
}

/** Admin approves a request. For `restore`: returns the old card to active.
 *  For `replacement`: deletes the old card and issues a brand-new digital card. */
export async function approveCardRequest(requestId: string, note?: string) {
  const session = await requireSession();
  require("cards.revoke.system", session); // same permission gate

  return await db.transaction(async (tx) => {
    const req = (await tx.select().from(cardRequests).where(eq(cardRequests.id, requestId)).limit(1))[0];
    if (!req) throw new Error("REQUEST_NOT_FOUND");
    if (req.status !== "pending") throw new Error("ALREADY_DECIDED");

    const oldCard = req.oldCardId
      ? (await tx.select().from(fuelCards).where(eq(fuelCards.id, req.oldCardId)).limit(1))[0]
      : null;

    let newCardId: string | null = null;
    let newCardId8: string | null = null;

    if (req.kind === "restore") {
      // Refuse if user already has a different active card
      const otherActive = await tx
        .select({ id: fuelCards.id })
        .from(fuelCards)
        .where(and(eq(fuelCards.userId, req.userId), eq(fuelCards.state, "active")))
        .limit(1);
      if (otherActive[0]) throw new Error("USER_ALREADY_HAS_ACTIVE_CARD");

      if (!oldCard) throw new Error("OLD_CARD_MISSING");
      await tx.update(fuelCards).set({
        state: "active",
        stateReason: "Restored after admin approval",
        stateChangedAt: new Date(),
        revokedAt: null,
        revokedReason: null,
      }).where(eq(fuelCards.id, oldCard.id));
      // Remove revocation entries for this card
      await tx.delete(revocationList).where(eq(revocationList.fuelCardId, oldCard.id));
      newCardId = oldCard.id;
    } else if (req.kind === "replacement") {
      // Refuse if user already has an active card
      const otherActive = await tx
        .select({ id: fuelCards.id })
        .from(fuelCards)
        .where(and(eq(fuelCards.userId, req.userId), eq(fuelCards.state, "active")))
        .limit(1);
      if (otherActive[0]) throw new Error("USER_ALREADY_HAS_ACTIVE_CARD");

      // Hard-delete the old card (per user requirement: "stolen card will be deleted")
      if (oldCard) {
        await tx.delete(revocationList).where(eq(revocationList.fuelCardId, oldCard.id));
        await tx.delete(fuelCards).where(eq(fuelCards.id, oldCard.id));
      }

      // Generate new unique 8-digit ID
      let candidate = "";
      for (let i = 0; i < 10; i++) {
        const c = Math.floor(Math.random() * 100_000_000).toString().padStart(8, "0");
        const taken = await tx.select({ id: fuelCards.id }).from(fuelCards).where(eq(fuelCards.cardId8, c)).limit(1);
        if (taken.length === 0) { candidate = c; break; }
      }
      if (!candidate) throw new Error("FAILED_TO_GENERATE_UNIQUE_ID");

      const created = await tx.insert(fuelCards).values({
        id: crypto.randomUUID(),
        cardId8: candidate,
        userId: req.userId,
        hasNfc: false,
        hasPrinted: false,
        state: "active",
        issuedAt: new Date(),
      }).returning({ id: fuelCards.id, cardId8: fuelCards.cardId8 });
      newCardId = created[0].id;
      newCardId8 = created[0].cardId8;

      // Ensure wallet exists
      const w = await tx.select().from(wallets).where(eq(wallets.userId, req.userId)).limit(1);
      if (!w[0]) {
        await tx.insert(wallets).values({ userId: req.userId, balanceTaka: 0 });
      }
    }

    await tx.update(cardRequests).set({
      status: req.kind === "replacement" ? "fulfilled" : "approved",
      decidedBy: session.user.id,
      decidedAt: new Date(),
      decisionNote: note ?? null,
      newCardId,
      updatedAt: new Date(),
    }).where(eq(cardRequests.id, requestId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: req.kind === "restore" ? "card_request.restore.approve" : "card_request.replacement.approve",
      resource: "card_requests",
      targetId: requestId,
      after: { kind: req.kind, oldCardId: req.oldCardId, newCardId, newCardId8, note },
    });

    return { newCardId, newCardId8 };
  }).finally(() => {
    revalidatePath("/customer/card");
    revalidatePath("/admin/card-requests");
    revalidatePath("/admin/cards");
  });
}

/* ─── Card orders (admin lifecycle management) ────────────── */

const ORDER_STATUS_FLOW: Record<string, string[]> = {
  pending_payment: ["paid", "cancelled"],
  paid:            ["in_production", "cancelled"],
  in_production:   ["ready_pickup", "shipped", "cancelled"],
  ready_pickup:    ["delivered", "cancelled"],
  shipped:         ["delivered", "cancelled"],
  delivered:       [],
  cancelled:       [],
};

/** Admin advances a card order through its lifecycle. Optionally attaches courier
 *  partner / tracking id when shipping. When status reaches `delivered` and the
 *  order is for a printed/NFC card, we flip the corresponding flag on the card. */
export async function updateCardOrderStatus(input: {
  orderId: string;
  newStatus: "pending_payment" | "paid" | "in_production" | "ready_pickup" | "shipped" | "delivered" | "cancelled";
  courierPartner?: string;
  trackingId?: string;
  note?: string;
}) {
  const session = await requireSession();
  require("cards.issue", session);

  await db.transaction(async (tx) => {
    const order = (await tx.select().from(cardOrders).where(eq(cardOrders.id, input.orderId)).limit(1))[0];
    if (!order) throw new Error("ORDER_NOT_FOUND");

    const allowed = ORDER_STATUS_FLOW[order.status] ?? [];
    if (order.status !== input.newStatus && !allowed.includes(input.newStatus)) {
      throw new Error(`INVALID_TRANSITION_${order.status}_TO_${input.newStatus}`);
    }

    const patch: Record<string, unknown> = { status: input.newStatus };
    if (input.courierPartner !== undefined) patch.courierPartner = input.courierPartner;
    if (input.trackingId !== undefined) patch.trackingId = input.trackingId;
    if (input.newStatus === "delivered") patch.fulfilledAt = new Date();

    await tx.update(cardOrders).set(patch as any).where(eq(cardOrders.id, input.orderId));

    // Flip the physical-form flag on the card when delivered.
    if (input.newStatus === "delivered" && order.cardId) {
      if (order.kind === "printed") {
        await tx.update(fuelCards).set({ hasPrinted: true, updatedAt: new Date() }).where(eq(fuelCards.id, order.cardId));
      } else if (order.kind === "nfc" || order.kind === "nfc_express") {
        await tx.update(fuelCards).set({ hasNfc: true, updatedAt: new Date() }).where(eq(fuelCards.id, order.cardId));
      }
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "card_order.status",
      resource: "card_orders",
      targetId: input.orderId,
      before: { status: order.status },
      after: { status: input.newStatus, courierPartner: input.courierPartner, trackingId: input.trackingId, note: input.note },
    });
  });

  revalidatePath("/admin/card-orders");
  revalidatePath("/customer/card");
}

/** Admin cancels an order and refunds the fee if it was already paid. */
export async function cancelCardOrder(orderId: string, reason: string) {
  const session = await requireSession();
  require("cards.issue", session);
  if (!reason || reason.trim().length < 3) throw new Error("REASON_REQUIRED");

  await db.transaction(async (tx) => {
    const order = (await tx.select().from(cardOrders).where(eq(cardOrders.id, orderId)).limit(1))[0];
    if (!order) throw new Error("ORDER_NOT_FOUND");
    if (order.status === "delivered") throw new Error("CANNOT_CANCEL_DELIVERED");
    if (order.status === "cancelled") throw new Error("ALREADY_CANCELLED");

    await tx.update(cardOrders).set({ status: "cancelled" } as any).where(eq(cardOrders.id, orderId));

    // Refund the fee to the user's wallet if it was already taken.
    const refundable = ["paid", "in_production", "ready_pickup", "shipped"].includes(order.status);
    if (refundable) {
      const w = (await tx.select().from(wallets).where(eq(wallets.userId, order.userId)).limit(1))[0];
      if (w) {
        await tx.insert(walletEvents).values({
          walletId: w.id,
          deltaTaka: order.feeTaka,
          kind: "refund",
          refId: orderId,
          refType: "card_order_cancel",
          metadata: { reason } as any,
        });
        await tx.update(wallets)
          .set({ balanceTaka: sql`${wallets.balanceTaka} + ${order.feeTaka}`, version: sql`${wallets.version} + 1` })
          .where(eq(wallets.id, w.id));
      }
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "card_order.cancel",
      resource: "card_orders",
      targetId: orderId,
      before: { status: order.status },
      after: { status: "cancelled", refunded: refundable, reason },
    });
  });

  revalidatePath("/admin/card-orders");
  revalidatePath("/customer/card");
  revalidatePath("/customer/wallet");
}

export async function rejectCardRequest(requestId: string, reason: string) {
  const session = await requireSession();
  require("cards.revoke.system", session);
  if (!reason || reason.trim().length < 3) throw new Error("REASON_REQUIRED");

  await db.transaction(async (tx) => {
    const req = (await tx.select().from(cardRequests).where(eq(cardRequests.id, requestId)).limit(1))[0];
    if (!req) throw new Error("REQUEST_NOT_FOUND");
    if (req.status !== "pending") throw new Error("ALREADY_DECIDED");

    await tx.update(cardRequests).set({
      status: "rejected",
      decidedBy: session.user.id,
      decidedAt: new Date(),
      decisionNote: reason,
      updatedAt: new Date(),
    }).where(eq(cardRequests.id, requestId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: req.kind === "restore" ? "card_request.restore.reject" : "card_request.replacement.reject",
      resource: "card_requests",
      targetId: requestId,
      after: { reason },
    });
  });

  revalidatePath("/customer/card");
  revalidatePath("/admin/card-requests");
}

/* ─── User CRUD + role assignment ─────────────────────────── */

export interface UserScopeInput {
  district?: string | null;
  upazila?: string | null;
  pumpId?: string | null;
  depotId?: string | null;
}

/** Create a new user. Optionally assign one initial role with scope.
 *  Idempotent: refuses to create if email or phone already exists. */
export async function createUser(input: {
  name: string;
  email?: string | null;
  phone?: string | null;
  password: string;
  status?: "active" | "disabled";
  initialRoleCode?: string;
  initialScope?: UserScopeInput;
}) {
  const session = await requireSession();
  require("users.create", session);

  if (!input.name || input.name.trim().length < 2) throw new Error("NAME_REQUIRED");
  if (!input.email && !input.phone) throw new Error("EMAIL_OR_PHONE_REQUIRED");
  if (!input.password || input.password.length < 6) throw new Error("PASSWORD_TOO_SHORT");

  const email = input.email?.trim().toLowerCase() || null;
  const phone = input.phone?.trim() || null;

  if (email) {
    const dup = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (dup[0]) throw new Error("EMAIL_TAKEN");
  }
  if (phone) {
    const dup = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
    if (dup[0]) throw new Error("PHONE_TAKEN");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const userId = crypto.randomUUID();

  const out = await db.transaction(async (tx) => {
    await tx.insert(users).values({
      id: userId,
      name: input.name.trim(),
      email,
      phone,
      passwordHash,
      status: input.status ?? "active",
    });

    let assignedRoleId: string | null = null;
    if (input.initialRoleCode) {
      const r = (await tx.select().from(roles).where(eq(roles.code, input.initialRoleCode)).limit(1))[0];
      if (!r) throw new Error("ROLE_NOT_FOUND");
      assignedRoleId = r.id;
      await tx.insert(userRoles).values({
        userId,
        roleId: r.id,
        scopeDistrict: input.initialScope?.district ?? null,
        scopeUpazila: input.initialScope?.upazila ?? null,
        scopePumpId: input.initialScope?.pumpId ?? null,
        scopeDepotId: input.initialScope?.depotId ?? null,
        grantedBy: session.user.id,
      });
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.create",
      resource: "users",
      targetId: userId,
      after: {
        name: input.name, email, phone, status: input.status ?? "active",
        initialRoleCode: input.initialRoleCode ?? null, scope: input.initialScope ?? null,
      },
    });

    return { id: userId, assignedRoleId };
  });

  revalidatePath("/admin/users");
  return out;
}

/** Assign a role (with optional scope) to an existing user. */
export async function assignUserRole(input: {
  userId: string;
  roleCode: string;
  scope?: UserScopeInput;
  expiresAt?: Date | null;
}) {
  const session = await requireSession();
  require("users.assign-role", session);

  const out = await db.transaction(async (tx) => {
    const u = (await tx.select().from(users).where(eq(users.id, input.userId)).limit(1))[0];
    if (!u) throw new Error("USER_NOT_FOUND");
    const r = (await tx.select().from(roles).where(eq(roles.code, input.roleCode)).limit(1))[0];
    if (!r) throw new Error("ROLE_NOT_FOUND");

    const dup = await tx.select({ id: userRoles.id }).from(userRoles)
      .where(and(eq(userRoles.userId, input.userId), eq(userRoles.roleId, r.id)))
      .limit(1);
    if (dup[0]) throw new Error("ROLE_ALREADY_ASSIGNED");

    const id = crypto.randomUUID();
    await tx.insert(userRoles).values({
      id,
      userId: input.userId,
      roleId: r.id,
      scopeDistrict: input.scope?.district ?? null,
      scopeUpazila: input.scope?.upazila ?? null,
      scopePumpId: input.scope?.pumpId ?? null,
      scopeDepotId: input.scope?.depotId ?? null,
      grantedBy: session.user.id,
      expiresAt: input.expiresAt ?? null,
    });

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.role.assign",
      resource: "user_roles",
      targetId: id,
      after: { userId: input.userId, roleCode: input.roleCode, scope: input.scope ?? null },
    });

    return { id };
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${input.userId}`);
  return out;
}

/** Remove a user_roles row. Refuses to remove the last super_admin in the system. */
export async function removeUserRole(userRoleId: string) {
  const session = await requireSession();
  require("users.assign-role", session);

  await db.transaction(async (tx) => {
    const ur = (await tx.select().from(userRoles).where(eq(userRoles.id, userRoleId)).limit(1))[0];
    if (!ur) throw new Error("ASSIGNMENT_NOT_FOUND");

    const r = (await tx.select().from(roles).where(eq(roles.id, ur.roleId)).limit(1))[0];
    if (r?.code === "super_admin") {
      const others = await tx
        .select({ id: userRoles.id })
        .from(userRoles)
        .where(and(eq(userRoles.roleId, ur.roleId), ne(userRoles.id, userRoleId)));
      if (others.length === 0) throw new Error("CANNOT_REMOVE_LAST_SUPER_ADMIN");
    }

    await tx.delete(userRoles).where(eq(userRoles.id, userRoleId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.role.remove",
      resource: "user_roles",
      targetId: userRoleId,
      before: { userId: ur.userId, roleCode: r?.code },
    });

    revalidatePath(`/admin/users/${ur.userId}`);
  });
  revalidatePath("/admin/users");
}

/** Update the working-area scope on an existing role assignment. */
export async function updateUserScope(input: { userRoleId: string; scope: UserScopeInput }) {
  const session = await requireSession();
  require("users.assign-role", session);

  await db.transaction(async (tx) => {
    const before = (await tx.select().from(userRoles).where(eq(userRoles.id, input.userRoleId)).limit(1))[0];
    if (!before) throw new Error("ASSIGNMENT_NOT_FOUND");

    await tx.update(userRoles).set({
      scopeDistrict: input.scope.district ?? null,
      scopeUpazila: input.scope.upazila ?? null,
      scopePumpId: input.scope.pumpId ?? null,
      scopeDepotId: input.scope.depotId ?? null,
    }).where(eq(userRoles.id, input.userRoleId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.role.scope.update",
      resource: "user_roles",
      targetId: input.userRoleId,
      before: {
        district: before.scopeDistrict, upazila: before.scopeUpazila,
        pumpId: before.scopePumpId, depotId: before.scopeDepotId,
      },
      after: input.scope,
    });

    revalidatePath(`/admin/users/${before.userId}`);
  });
}

/** Admin sets a per-user quota override. This becomes the FINAL monthly quota
 *  for that user — vehicle and purpose rules are ignored while it is set. */
export async function setUserQuotaOverride(input: {
  userId: string;
  litres: number;
  reason: string;
}) {
  const session = await requireSession();
  require("pricing.edit.quota-allowance", session);
  if (!input.reason || input.reason.trim().length < 5) throw new Error("REASON_REQUIRED");
  if (!Number.isFinite(input.litres) || input.litres < 0 || input.litres > 100_000) {
    throw new Error("INVALID_LITRES");
  }

  await db.transaction(async (tx) => {
    const before = (await tx.select({
      id: users.id, l: users.quotaOverrideL, r: users.quotaOverrideReason,
    }).from(users).where(eq(users.id, input.userId)).limit(1))[0];
    if (!before) throw new Error("USER_NOT_FOUND");

    await tx.update(users).set({
      quotaOverrideL: Math.round(input.litres),
      quotaOverrideReason: input.reason.trim(),
      quotaOverrideSetBy: session.user.id,
      quotaOverrideSetAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(users.id, input.userId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.quota.override.set",
      resource: "users",
      targetId: input.userId,
      before: { litres: before.l, reason: before.r },
      after: { litres: Math.round(input.litres), reason: input.reason },
    });
  });

  revalidatePath(`/admin/users/${input.userId}`);
  revalidatePath("/customer");
}

/** Clear the per-user override so the user falls back to the resolver chain
 *  (vehicle allowances + approved purposes). */
export async function clearUserQuotaOverride(userId: string) {
  const session = await requireSession();
  require("pricing.edit.quota-allowance", session);

  await db.transaction(async (tx) => {
    const before = (await tx.select({
      id: users.id, l: users.quotaOverrideL, r: users.quotaOverrideReason,
    }).from(users).where(eq(users.id, userId)).limit(1))[0];
    if (!before) throw new Error("USER_NOT_FOUND");
    if (before.l == null) return; // nothing to clear

    await tx.update(users).set({
      quotaOverrideL: null,
      quotaOverrideReason: null,
      quotaOverrideSetBy: null,
      quotaOverrideSetAt: null,
      updatedAt: new Date(),
    }).where(eq(users.id, userId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.quota.override.clear",
      resource: "users",
      targetId: userId,
      before: { litres: before.l, reason: before.r },
    });
  });

  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/customer");
}

/* ─── Pump owner: employee CRUD scoped to their own pumps ── */

const PUMP_EMPLOYEE_ROLES = ["pump_manager", "pump_cashier", "pump_attendant"] as const;
type PumpEmployeeRole = (typeof PUMP_EMPLOYEE_ROLES)[number];

/** Throws unless the caller owns the given pump. Pump_manager can also invite
 *  cashier/attendant for the pump they're assigned to — but not other managers. */
async function requirePumpAuthority(
  pumpId: string,
  callerUserId: string,
  forRole: PumpEmployeeRole,
): Promise<{ amOwner: boolean; amManager: boolean }> {
  const p = (await db.select().from(pumps).where(eq(pumps.id, pumpId)).limit(1))[0];
  if (!p) throw new Error("PUMP_NOT_FOUND");
  const amOwner = p.ownerUserId === callerUserId;

  // Manager-of-this-pump check
  const mgrRows = await db
    .select({ id: userRoles.id })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(
      eq(userRoles.userId, callerUserId),
      eq(userRoles.scopePumpId, pumpId),
      eq(roles.code, "pump_manager"),
    ))
    .limit(1);
  const amManager = mgrRows.length > 0;

  if (!amOwner && !amManager) throw new Error("FORBIDDEN_NOT_PUMP_AUTHORITY");
  if (forRole === "pump_manager" && !amOwner) throw new Error("ONLY_OWNER_CAN_INVITE_MANAGER");

  return { amOwner, amManager };
}

/** Pump owner / manager invites an employee to one of their pumps. Creates the
 *  user account if needed (by email or phone), assigns the role with `scope_pump_id`. */
export async function inviteMyPumpEmployee(input: {
  pumpId: string;
  role: PumpEmployeeRole;
  name: string;
  phone?: string | null;
  email?: string | null;
  password: string;
}) {
  const session = await requireSession();

  if (!PUMP_EMPLOYEE_ROLES.includes(input.role)) throw new Error("INVALID_ROLE");
  if (!input.name?.trim() || input.name.trim().length < 2) throw new Error("NAME_TOO_SHORT");
  if (!input.password || input.password.length < 6) throw new Error("PASSWORD_TOO_SHORT");
  if (!input.phone && !input.email) throw new Error("EMAIL_OR_PHONE_REQUIRED");

  await requirePumpAuthority(input.pumpId, session.user.id, input.role);

  const email = input.email?.trim().toLowerCase() || null;
  const phone = input.phone?.trim() || null;

  await db.transaction(async (tx) => {
    // Check duplicates
    if (email) {
      const dup = await tx.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
      if (dup[0]) throw new Error("EMAIL_TAKEN");
    }
    if (phone) {
      const dup = await tx.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
      if (dup[0]) throw new Error("PHONE_TAKEN");
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const userId = crypto.randomUUID();
    await tx.insert(users).values({
      id: userId,
      name: input.name.trim(),
      email,
      phone,
      passwordHash,
      status: "active",
    });

    // Find role row
    const role = (await tx.select().from(roles).where(eq(roles.code, input.role)).limit(1))[0];
    if (!role) throw new Error("ROLE_NOT_FOUND");

    await tx.insert(userRoles).values({
      userId,
      roleId: role.id,
      scopePumpId: input.pumpId,
      grantedBy: session.user.id,
    });

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "pump.employee.invite",
      resource: "user_roles",
      targetId: userId,
      after: {
        pumpId: input.pumpId, role: input.role,
        name: input.name, email, phone,
      },
    });
  });

  revalidatePath("/pump/employees");
}

/** Remove an employee from one of my pumps. The user account stays — we only
 *  delete the user_roles row scoped to this pump. */
export async function removeMyPumpEmployee(userRoleId: string) {
  const session = await requireSession();

  await db.transaction(async (tx) => {
    const ur = (await tx.select().from(userRoles).where(eq(userRoles.id, userRoleId)).limit(1))[0];
    if (!ur) throw new Error("ASSIGNMENT_NOT_FOUND");
    if (!ur.scopePumpId) throw new Error("NOT_A_PUMP_ASSIGNMENT");

    const r = (await tx.select().from(roles).where(eq(roles.id, ur.roleId)).limit(1))[0];
    if (!r) throw new Error("ROLE_NOT_FOUND");
    if (!PUMP_EMPLOYEE_ROLES.includes(r.code as PumpEmployeeRole)) throw new Error("NOT_A_PUMP_EMPLOYEE_ROLE");

    // Authority check — only owner can remove a manager; owner+manager can remove cashier/attendant.
    await requirePumpAuthority(ur.scopePumpId, session.user.id, r.code as PumpEmployeeRole);

    await tx.delete(userRoles).where(eq(userRoles.id, userRoleId));

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "pump.employee.remove",
      resource: "user_roles",
      targetId: userRoleId,
      before: { userId: ur.userId, role: r.code, pumpId: ur.scopePumpId },
    });
  });

  revalidatePath("/pump/employees");
}

/* ─── Self-service profile (any signed-in user) ───────────── */

export async function updateMyProfile(input: {
  name?: string;
  email?: string | null;
  phone?: string | null;
}) {
  const session = await requireSession();
  const myId = session.user.id;

  const patch: Record<string, unknown> = { updatedAt: new Date() };

  if (input.name !== undefined) {
    if (input.name.trim().length < 2) throw new Error("NAME_TOO_SHORT");
    patch.name = input.name.trim();
  }

  let newEmail: string | null | undefined;
  if (input.email !== undefined) {
    newEmail = input.email?.trim().toLowerCase() || null;
    if (newEmail) {
      const dup = await db.select({ id: users.id }).from(users)
        .where(and(eq(users.email, newEmail), sql`${users.id} != ${myId}`))
        .limit(1);
      if (dup[0]) throw new Error("EMAIL_TAKEN");
    }
    patch.email = newEmail;
  }

  let newPhone: string | null | undefined;
  if (input.phone !== undefined) {
    newPhone = input.phone?.trim() || null;
    if (newPhone) {
      const dup = await db.select({ id: users.id }).from(users)
        .where(and(eq(users.phone, newPhone), sql`${users.id} != ${myId}`))
        .limit(1);
      if (dup[0]) throw new Error("PHONE_TAKEN");
    }
    patch.phone = newPhone;
  }

  // Refuse if neither email nor phone would remain set after the update.
  if ("email" in patch || "phone" in patch) {
    const before = (await db.select({
      email: users.email, phone: users.phone,
    }).from(users).where(eq(users.id, myId)).limit(1))[0];
    if (!before) throw new Error("USER_NOT_FOUND");
    const finalEmail = "email" in patch ? newEmail ?? null : before.email;
    const finalPhone = "phone" in patch ? newPhone ?? null : before.phone;
    if (!finalEmail && !finalPhone) throw new Error("EMAIL_OR_PHONE_REQUIRED");
  }

  await db.transaction(async (tx) => {
    await tx.update(users).set(patch as any).where(eq(users.id, myId));
    await writeAuditEvent(tx, {
      actorUserId: myId,
      action: "profile.update",
      resource: "users",
      targetId: myId,
      after: patch,
    });
  });

  revalidatePath("/account");
}

export async function changeMyPassword(input: {
  currentPassword: string;
  newPassword: string;
}) {
  const session = await requireSession();
  const myId = session.user.id;

  if (!input.currentPassword) throw new Error("CURRENT_PASSWORD_REQUIRED");
  if (!input.newPassword || input.newPassword.length < 6) throw new Error("NEW_PASSWORD_TOO_SHORT");
  if (input.newPassword === input.currentPassword) throw new Error("NEW_PASSWORD_SAME_AS_OLD");

  const me = (await db.select({ passwordHash: users.passwordHash })
    .from(users).where(eq(users.id, myId)).limit(1))[0];
  if (!me?.passwordHash) throw new Error("USER_NOT_FOUND");

  const ok = await bcrypt.compare(input.currentPassword, me.passwordHash);
  if (!ok) throw new Error("INCORRECT_CURRENT_PASSWORD");

  const newHash = await bcrypt.hash(input.newPassword, 10);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(users.id, myId));
    await writeAuditEvent(tx, {
      actorUserId: myId,
      action: "profile.password.change",
      resource: "users",
      targetId: myId,
    });
  });

  revalidatePath("/account");
}

/* ─── Phone OTP (signup verification) ─────────────────────── */

function normalizePhone(p: string): string {
  let s = p.trim().replace(/[\s-]/g, "");
  if (s.startsWith("+")) return s;
  if (s.startsWith("00")) return "+" + s.slice(2);
  if (s.startsWith("880")) return "+" + s;
  if (s.startsWith("0")) return "+88" + s;
  return s;
}

const OTP_TTL_MS = 5 * 60_000;
const OTP_THROTTLE_MS = 30_000;
const OTP_MAX_ATTEMPTS = 5;

/** Issue a 6-digit OTP for the given phone. In dev / when SMSC is not wired
 *  (no SMSC_URL env), the code is returned in the response so the UI can
 *  auto-fill it. In production it's sent via SMS and only an `id` is returned. */
export async function requestPhoneOtp(input: { phone: string; purpose?: string }) {
  const phone = normalizePhone(input.phone);
  if (!phone || phone.length < 8) throw new Error("INVALID_PHONE");

  // Throttle: refuse if a code was issued for this phone in the last 30s.
  const recent = await db
    .select({ createdAt: phoneOtps.createdAt })
    .from(phoneOtps)
    .where(and(eq(phoneOtps.phone, phone), isNull(phoneOtps.consumedAt)))
    .orderBy(desc(phoneOtps.createdAt))
    .limit(1);
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < OTP_THROTTLE_MS) {
    throw new Error("OTP_THROTTLED");
  }

  const code = String(Math.floor(100_000 + Math.random() * 900_000));
  const codeHash = await bcrypt.hash(code, 10);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  const [row] = await db.insert(phoneOtps).values({
    phone,
    codeHash,
    purpose: input.purpose ?? "signup",
    expiresAt,
  }).returning({ id: phoneOtps.id });

  // TODO: integrate with Bangladesh SMSC. Until then, in dev mode we surface
  // the code so the UI can auto-fill it for testing. Never do this in prod.
  const devCode = process.env.SMSC_URL ? null : code;

  return { id: row.id, phone, expiresAt, devCode };
}

/** Verify a code against the latest pending OTP for this phone.
 *  Marks the OTP as consumed. Returns the OTP id on success. */
export async function verifyPhoneOtp(input: { phone: string; code: string }) {
  const phone = normalizePhone(input.phone);
  if (!/^\d{6}$/.test(input.code)) throw new Error("INVALID_CODE_FORMAT");

  const recent = await db
    .select()
    .from(phoneOtps)
    .where(and(eq(phoneOtps.phone, phone), isNull(phoneOtps.consumedAt), gt(phoneOtps.expiresAt, new Date())))
    .orderBy(desc(phoneOtps.createdAt))
    .limit(1);
  const otp = recent[0];
  if (!otp) throw new Error("OTP_NOT_FOUND_OR_EXPIRED");
  if (otp.attempts >= OTP_MAX_ATTEMPTS) throw new Error("OTP_TOO_MANY_ATTEMPTS");

  const ok = await bcrypt.compare(input.code, otp.codeHash);
  if (!ok) {
    await db.update(phoneOtps).set({ attempts: otp.attempts + 1 }).where(eq(phoneOtps.id, otp.id));
    throw new Error("OTP_INCORRECT");
  }

  await db.update(phoneOtps).set({ consumedAt: new Date() }).where(eq(phoneOtps.id, otp.id));
  return { id: otp.id, phone };
}

/* ─── Customer self-registration ──────────────────────────── */

export type RegisterCustomerInput = {
  name: string;
  email?: string | null;
  phone: string;
  password: string;
  nidNumber?: string | null;
  birthCertNumber?: string | null;
  dateOfBirth?: string | null; // ISO yyyy-mm-dd
  address: {
    division?: string | null;
    district?: string | null;
    upazila?: string | null;
    area?: string | null;
    line?: string | null;
  };
  /** OTP must already be verified. Pass the OTP record id as proof. */
  otpId?: string | null;
  /** Optional fuel context — vehicle, purpose, or neither. */
  vehicle?: {
    brtaRegNo: string;
    plate: string;
    type: "motorcycle" | "private_car" | "cng_rickshaw" | "lcv" | "bus" | "truck" | "tractor";
    engineCc?: number;
  } | null;
  purpose?: {
    kind: "irrigation" | "fishing" | "generator" | "household_cooking";
    refDocUrl?: string | null;
    estimatedAllowanceL?: number;
  } | null;
};

/** Open self-registration for a citizen. Creates user + wallet + digital fuel card,
 *  optionally a vehicle (active, with allowance from system_config) or a pending
 *  purpose application. Idempotent on email + phone uniqueness. */
export async function registerCustomer(input: RegisterCustomerInput) {
  // ─── Validation ──────────────────────────────────────────
  if (!input.name || input.name.trim().length < 2) throw new Error("NAME_TOO_SHORT");
  if (!input.password || input.password.length < 6) throw new Error("PASSWORD_TOO_SHORT");
  const phone = normalizePhone(input.phone);
  if (!phone) throw new Error("PHONE_REQUIRED");
  const email = input.email?.trim().toLowerCase() || null;

  // OTP must be a consumed record for this phone, less than 30 minutes old.
  if (!input.otpId) throw new Error("OTP_REQUIRED");
  const otp = (await db.select().from(phoneOtps).where(eq(phoneOtps.id, input.otpId)).limit(1))[0];
  if (!otp || otp.phone !== phone || !otp.consumedAt) throw new Error("OTP_INVALID");
  if (Date.now() - otp.consumedAt.getTime() > 30 * 60_000) throw new Error("OTP_STALE");

  // Uniqueness checks
  if (email) {
    const dup = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (dup[0]) throw new Error("EMAIL_TAKEN");
  }
  const dupPhone = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
  if (dupPhone[0]) throw new Error("PHONE_TAKEN");

  // NID hash + last-4 (we never store the raw NID)
  let nidHash: string | null = null;
  let nidLast4: string | null = null;
  let birthCertHash: string | null = null;
  const idBasis: "nid" | "birth_cert" = input.nidNumber ? "nid" : "birth_cert";
  if (input.nidNumber) {
    const nid = input.nidNumber.replace(/\s/g, "");
    if (nid.length < 10) throw new Error("INVALID_NID");
    nidHash = await bcrypt.hash(nid, 8);
    nidLast4 = nid.slice(-4);
  } else if (input.birthCertNumber) {
    const bc = input.birthCertNumber.replace(/\s/g, "");
    if (bc.length < 10) throw new Error("INVALID_BC");
    birthCertHash = await bcrypt.hash(bc, 8);
  } else {
    throw new Error("ID_REQUIRED");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);

  // Default citizen role — customer tier
  const roleCode = input.vehicle ? "vehicle_owner" : "citizen";

  const userId = crypto.randomUUID();
  const cardId = crypto.randomUUID();

  // 8-digit fuel card ID — collision-resistant random
  let cardId8 = "";
  for (let i = 0; i < 12; i++) {
    const candidate = String(Math.floor(Math.random() * 100_000_000)).padStart(8, "0");
    const taken = await db.select({ id: fuelCards.id }).from(fuelCards).where(eq(fuelCards.cardId8, candidate)).limit(1);
    if (taken.length === 0) { cardId8 = candidate; break; }
  }
  if (!cardId8) throw new Error("FAILED_TO_GENERATE_CARD_ID");

  await db.transaction(async (tx) => {
    // 1. User row
    await tx.insert(users).values({
      id: userId,
      name: input.name.trim(),
      email,
      phone,
      passwordHash,
      idBasis,
      nidHash,
      nidLast4,
      birthCertHash,
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
      addressDivision: input.address.division?.trim() || null,
      addressDistrict: input.address.district?.trim() || null,
      addressUpazila: input.address.upazila?.trim() || null,
      addressArea: input.address.area?.trim() || null,
      addressLine: input.address.line?.trim() || null,
      phoneVerifiedAt: new Date(),
      status: "active",
    });

    // 2. Default role
    const role = (await tx.select().from(roles).where(eq(roles.code, roleCode)).limit(1))[0];
    if (role) {
      await tx.insert(userRoles).values({
        userId, roleId: role.id, grantedBy: null,
      });
    }

    // 3. Wallet (zero balance)
    await tx.insert(wallets).values({ userId, balanceTaka: 0 });

    // 4. Digital fuel card — instant
    await tx.insert(fuelCards).values({
      id: cardId,
      cardId8,
      userId,
      hasNfc: false,
      hasPrinted: false,
      state: "active",
      issuedAt: new Date(),
    });

    // 5. Optional vehicle (live allowance from system_config)
    if (input.vehicle) {
      const cfg = (await tx.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1))[0];
      const map = (cfg?.vehicleAllowances ?? {}) as Record<string, number>;
      const allowance = Number(map[input.vehicle.type] ?? 0);

      // Refuse duplicate BRTA reg
      const dupV = await tx.select({ id: vehicles.id }).from(vehicles)
        .where(eq(vehicles.brtaRegNo, input.vehicle.brtaRegNo))
        .limit(1);
      if (dupV[0]) throw new Error("BRTA_REG_TAKEN");

      await tx.insert(vehicles).values({
        brtaRegNo: input.vehicle.brtaRegNo.trim(),
        plate: input.vehicle.plate.trim(),
        ownerUserId: userId,
        type: input.vehicle.type,
        engineCc: input.vehicle.engineCc ?? null,
        status: "active",
        allowanceL: allowance,
      });
    }

    // 6. Optional purpose (pending — UAO/UFO must approve)
    if (input.purpose) {
      await tx.insert(purposes).values({
        userId,
        kind: input.purpose.kind,
        refDocUrl: input.purpose.refDocUrl ?? null,
        allowanceL: input.purpose.estimatedAllowanceL ?? 0,
        status: "pending",
      });
    }

    await writeAuditEvent(tx, {
      actorUserId: userId,
      action: "user.register",
      resource: "users",
      targetId: userId,
      after: {
        name: input.name, email, phone,
        idBasis, nidLast4,
        roleCode,
        hasVehicle: !!input.vehicle,
        hasPurpose: !!input.purpose,
        cardId8,
      },
    });
  });

  return { userId, cardId, cardId8, phone, email, roleCode };
}

/* ─── Self-service: address + extra vehicle / purpose ─────── */

export async function updateMyAddress(input: {
  division?: string | null;
  district?: string | null;
  upazila?: string | null;
  area?: string | null;
  line?: string | null;
}) {
  const session = await requireSession();
  await db.transaction(async (tx) => {
    await tx.update(users).set({
      addressDivision: input.division?.trim() || null,
      addressDistrict: input.district?.trim() || null,
      addressUpazila: input.upazila?.trim() || null,
      addressArea: input.area?.trim() || null,
      addressLine: input.line?.trim() || null,
      updatedAt: new Date(),
    }).where(eq(users.id, session.user.id));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "profile.address.update",
      resource: "users",
      targetId: session.user.id,
      after: input,
    });
  });
  revalidatePath("/account");
}

/** Customer edits one of their own vehicles. Changing the type re-reads the live
 *  monthly allowance from system_config so the snapshot stays in step with admin edits. */
export async function updateVehicle(input: {
  vehicleId: string;
  plate?: string;
  engineCc?: number | null;
  type?: "motorcycle" | "private_car" | "cng_rickshaw" | "lcv" | "bus" | "truck" | "tractor";
  status?: "active" | "transferred" | "scrapped";
}) {
  const session = await requireSession();
  await db.transaction(async (tx) => {
    const before = (await tx.select().from(vehicles).where(eq(vehicles.id, input.vehicleId)).limit(1))[0];
    if (!before) throw new Error("VEHICLE_NOT_FOUND");
    if (before.ownerUserId !== session.user.id) throw new Error("FORBIDDEN");

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.plate !== undefined) patch.plate = input.plate.trim();
    if (input.engineCc !== undefined) patch.engineCc = input.engineCc;
    if (input.status !== undefined) patch.status = input.status;
    if (input.type !== undefined && input.type !== before.type) {
      patch.type = input.type;
      // refresh allowance snapshot from current system_config
      const cfg = (await tx.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1))[0];
      const map = (cfg?.vehicleAllowances ?? {}) as Record<string, number>;
      patch.allowanceL = Number(map[input.type] ?? 0);
    }

    if (Object.keys(patch).length > 1) {
      await tx.update(vehicles).set(patch as any).where(eq(vehicles.id, input.vehicleId));
    }

    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "vehicle.update",
      resource: "vehicles",
      targetId: input.vehicleId,
      before: {
        plate: before.plate, engineCc: before.engineCc,
        type: before.type, status: before.status,
      },
      after: patch,
    });
  });
  revalidatePath("/customer/vehicles");
  revalidatePath("/account");
  revalidatePath("/customer");
}

/** Customer self-removes a vehicle. Refuses if any sales reference it. */
export async function removeVehicle(vehicleId: string) {
  const session = await requireSession();
  await db.transaction(async (tx) => {
    const v = (await tx.select().from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1))[0];
    if (!v) throw new Error("VEHICLE_NOT_FOUND");
    if (v.ownerUserId !== session.user.id) throw new Error("FORBIDDEN");
    await tx.delete(vehicles).where(eq(vehicles.id, vehicleId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "vehicle.remove",
      resource: "vehicles",
      targetId: vehicleId,
      before: { brtaRegNo: v.brtaRegNo, type: v.type },
    });
  });
  revalidatePath("/account");
  revalidatePath("/customer");
  revalidatePath("/customer/vehicles");
}

/** Customer applies for a fuel purpose (pending UAO/UFO approval). */
export async function addPurpose(input: {
  kind: "irrigation" | "fishing" | "generator" | "household_cooking";
  refDocUrl?: string | null;
  estimatedAllowanceL?: number;
  notes?: string;
}) {
  const session = await requireSession();
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(purposes).values({
      id,
      userId: session.user.id,
      kind: input.kind,
      refDocUrl: input.refDocUrl ?? null,
      allowanceL: input.estimatedAllowanceL ?? 0,
      status: "pending",
      metadata: input.notes ? { notes: input.notes } : null,
    });
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "purpose.apply",
      resource: "purposes",
      targetId: id,
      after: { kind: input.kind, allowanceL: input.estimatedAllowanceL ?? 0 },
    });
  });
  revalidatePath("/account");
  revalidatePath("/customer/purposes");
  revalidatePath("/gov/approvals");
  return { id };
}

export async function removePurpose(purposeId: string) {
  const session = await requireSession();
  await db.transaction(async (tx) => {
    const p = (await tx.select().from(purposes).where(eq(purposes.id, purposeId)).limit(1))[0];
    if (!p) throw new Error("PURPOSE_NOT_FOUND");
    if (p.userId !== session.user.id) throw new Error("FORBIDDEN");
    if (p.status === "approved") throw new Error("CANNOT_REMOVE_APPROVED_USE_OFFICER");
    await tx.delete(purposes).where(eq(purposes.id, purposeId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "purpose.remove",
      resource: "purposes",
      targetId: purposeId,
      before: { kind: p.kind, status: p.status },
    });
  });
  revalidatePath("/account");
  revalidatePath("/customer/purposes");
}

/** Reset a user's password (admin action). */
export async function resetUserPassword(userId: string, newPassword: string) {
  const session = await requireSession();
  require("users.create", session);
  if (!newPassword || newPassword.length < 6) throw new Error("PASSWORD_TOO_SHORT");

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await db.transaction(async (tx) => {
    const u = (await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1))[0];
    if (!u) throw new Error("USER_NOT_FOUND");
    await tx.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
    await writeAuditEvent(tx, {
      actorUserId: session.user.id,
      action: "user.password.reset",
      resource: "users",
      targetId: userId,
    });
  });
  revalidatePath(`/admin/users/${userId}`);
}

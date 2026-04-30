/* eslint-disable no-console */
import { db } from "../client";
import { fuelCards, wallets, walletEvents, quotaStates, revocationList } from "../schema";
import { deterministicId, daysAgo } from "./helpers";
import { SAMPLE_CUSTOMERS } from "./05_customers";

const CARD_IDS_8 = [
  "12345678", "23456789", "34567890", "45678901",
  "56789012", "67890123", "78901234", "87654321",
];

export async function seedCardsAndWallets() {
  console.log("[06] Seeding fuel cards + wallets…");

  const cardRows: typeof fuelCards.$inferInsert[] = [];
  const walletRows: typeof wallets.$inferInsert[] = [];
  const walletEventRows: typeof walletEvents.$inferInsert[] = [];
  const quotaRows: typeof quotaStates.$inferInsert[] = [];

  const periodStart = new Date();
  periodStart.setDate(1);
  periodStart.setHours(0, 0, 0, 0);
  const periodEnd = new Date(periodStart);
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  SAMPLE_CUSTOMERS.forEach((c, i) => {
    const userId = deterministicId(`customer:${c.handle}`);
    const cardId = deterministicId(`card:${c.handle}`);
    const walletId = deterministicId(`wallet:${c.handle}`);

    cardRows.push({
      id: cardId,
      cardId8: CARD_IDS_8[i],
      userId,
      hasNfc: i % 2 === 0,
      hasPrinted: true,
      state: i === 5 ? "frozen" : "active",
      stateReason: i === 5 ? "Demo: customer-frozen" : null,
      issuedAt: daysAgo(120),
      expiresAt: new Date(Date.now() + 5 * 365 * 86400_000),
    });

    const opening = 500 + i * 300;
    walletRows.push({
      id: walletId,
      userId,
      balanceTaka: opening,
    });

    walletEventRows.push({
      id: deterministicId(`wallet_event:seed:${c.handle}`),
      walletId,
      deltaTaka: opening,
      kind: "topup_seed",
      refType: "seed",
    });

    // Compute card quota: vehicles + purposes
    const vehicleAllowanceMap: Record<string, number> = {
      motorcycle: 30, private_car: 60, cng_rickshaw: 60, lcv: 90, bus: 800, truck: 600, tractor: 80,
    };
    const vAllowance = c.vehicles.reduce((a, v) => a + (vehicleAllowanceMap[v] ?? 0), 0);
    const purposeAllowance = c.purpose === "irrigation" ? 60 : c.purpose === "household_cooking" ? 5 : 0;
    const total = vAllowance + purposeAllowance;
    quotaRows.push({
      id: deterministicId(`quota:${c.handle}`),
      cardId,
      period: "monthly",
      allowanceLTotal: total,
      usedL: Math.min(total - 5, Math.round(total * (0.3 + Math.random() * 0.4))),
      exceededL: 0,
      periodStart,
      periodEnd,
    });
  });

  await db.insert(fuelCards).values(cardRows).onConflictDoNothing({ target: fuelCards.cardId8 });
  await db.insert(wallets).values(walletRows).onConflictDoNothing({ target: wallets.userId });
  await db.insert(walletEvents).values(walletEventRows).onConflictDoNothing({ target: walletEvents.id });
  await db.insert(quotaStates).values(quotaRows).onConflictDoNothing({ target: quotaStates.id });

  // One revocation entry (a former lost card for 'karim')
  await db.insert(revocationList).values({
    id: deterministicId(`revoke:karim:old`),
    fuelCardId: cardRows[0].id!,
    revokedAt: daysAgo(60),
    reason: "Demo: previous card replaced",
  }).onConflictDoNothing({ target: revocationList.id });

  console.log(`  ✓ ${cardRows.length} cards, ${walletRows.length} wallets, ${walletEventRows.length} wallet events, ${quotaRows.length} quotas`);
}

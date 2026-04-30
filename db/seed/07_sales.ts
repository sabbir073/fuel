/* eslint-disable no-console */
import { db } from "../client";
import { sales, walletEvents } from "../schema";
import { deterministicId, daysAgo, pick } from "./helpers";
import { SAMPLE_CUSTOMERS } from "./05_customers";

const PUMP_CODES = ["CUM-042", "MYM-017", "KHL-031", "SYL-009", "RNG-022"];
const ENTRY_METHODS = ["nfc", "qr", "manual"] as const;
const FUEL_TYPES_BY_VEHICLE: Record<string, string[]> = {
  motorcycle: ["petrol", "octane"],
  private_car: ["petrol", "octane"],
  cng_rickshaw: ["cng"],
  lcv: ["diesel"],
  bus: ["diesel"],
  truck: ["diesel"],
  tractor: ["diesel"],
};
const PRICE_PER_L: Record<string, number> = {
  petrol: 130,
  octane: 135,
  diesel: 109,
  cng: 39,
  kerosene: 95,
};

export async function seedSales() {
  console.log("[07] Seeding ~20 sales per customer…");

  const saleRows: typeof sales.$inferInsert[] = [];
  const walletDebitRows: typeof walletEvents.$inferInsert[] = [];

  for (const c of SAMPLE_CUSTOMERS) {
    const cardId = deterministicId(`card:${c.handle}`);
    const walletId = deterministicId(`wallet:${c.handle}`);
    const cardId8 = ["12345678","23456789","34567890","45678901","56789012","67890123","78901234","87654321"][SAMPLE_CUSTOMERS.indexOf(c)];

    for (let i = 0; i < 20; i++) {
      const vehicleType = pick(c.vehicles);
      const fuelType = pick(FUEL_TYPES_BY_VEHICLE[vehicleType]) as any;
      const litres = +(3 + Math.random() * 25).toFixed(1);
      const taka = +(litres * PRICE_PER_L[fuelType]).toFixed(2);
      const dispensedAt = daysAgo(Math.random() * 30);
      const pump = pick(PUMP_CODES);
      const clientUuid = `seed-${c.handle}-${i}`;
      const saleId = deterministicId(`sale:${clientUuid}`);
      const entry = pick([...ENTRY_METHODS]);
      const status = i === 3 ? "provisional" : "recorded";
      const quotaStatus = i === 7 && c.handle === "karim" ? "exceeded" : "within";

      saleRows.push({
        id: saleId,
        clientUuid,
        pumpId: deterministicId(`pump:${pump}`),
        employeeId: deterministicId(`user:pump_attendant`),
        fuelCardId: cardId,
        cardId8Snapshot: cardId8,
        entryMethod: entry,
        fuelType,
        litres,
        takaCharged: taka,
        takaSubsidyEstimate: 0,
        feeTaka: 0.10,
        status,
        quotaStatus,
        dispensedAt,
        syncedAt: dispensedAt,
      });

      // Wallet fee debit (the ৳0.10 charge, not the fuel cost itself)
      walletDebitRows.push({
        id: deterministicId(`we:${clientUuid}:fee`),
        walletId,
        deltaTaka: -0.10,
        kind: "fee_debit",
        refId: saleId,
        refType: "sale",
      });
    }
  }

  await db.insert(sales).values(saleRows).onConflictDoNothing({ target: sales.clientUuid });
  await db.insert(walletEvents).values(walletDebitRows).onConflictDoNothing({ target: walletEvents.id });

  console.log(`  ✓ ${saleRows.length} sales, ${walletDebitRows.length} wallet fee-debit events`);
}

/* eslint-disable no-console */
import { db } from "../client";
import { systemConfig } from "../schema";
import { sql } from "drizzle-orm";

export async function seedSystemConfig() {
  console.log("[01] Seeding system_config singleton…");

  const row = {
    id: "singleton",
    perRefuelFeeBdt: 0.10,
    feeAllocation: { treasury: 0.06, pump: 0.02, om: 0.02 },
    printedCardPrice: 50,
    nfcCardPrice: 500,
    nfcReplacementFirst: 200,
    nfcReplacementSubsequent: 500,
    expressCourier: 200,
    birthCertCardPrice: 100,
    vehicleAllowances: {
      motorcycle: 30,
      private_car: 60,
      cng_rickshaw: 60,
      lcv: 90,
      bus: 800,
      truck: 600,
      tractor: 80,
    },
    purposeFormulas: {
      irrigation: "24 L diesel / acre / season",
      fishing: "varies by boat type",
      generator: "per kW capacity",
      household_cooking: "5 L/month per family of 4",
    },
    anomalyThresholds: { overusePct: 200, geoSpreadKm: 200, freqPerDay: 3 },
    reconFlagPct: 0.3,
    reconSuspendPct: 1.0,
    inspectorCoveragePctPerDay: 20,
  };

  await db.insert(systemConfig).values(row).onConflictDoNothing({ target: systemConfig.id });
  console.log("  ✓ system_config singleton ensured");
}

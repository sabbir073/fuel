/* eslint-disable no-console */
import { db } from "../client";
import { depots, pumps, tankers, depotDispatches, pumpReceipts, tankerGpsPings } from "../schema";
import { deterministicId, daysAgo } from "./helpers";

export async function seedSupplyChain() {
  console.log("[04] Seeding depots, pumps, tankers, dispatches…");

  // Depots
  const depotsData = [
    { code: "DEP-CTG-PATENGA", name: "Patenga Depot, Chattogram", district: "Chattogram", lat: 22.2300, lng: 91.7800, manager: "depot_manager" },
    { code: "DEP-KHL-DAULATPUR", name: "Daulatpur Depot, Khulna", district: "Khulna", lat: 22.8500, lng: 89.5200 },
    { code: "DEP-DHA-FATULLAH", name: "Fatullah Depot, Dhaka", district: "Narayanganj", lat: 23.6100, lng: 90.4900 },
  ];
  const depotRows = depotsData.map((d) => ({
    id: deterministicId(`depot:${d.code}`),
    bpcCode: d.code,
    name: d.name,
    district: d.district,
    geoLat: d.lat,
    geoLng: d.lng,
    managerUserId: d.manager ? deterministicId(`user:${d.manager}`) : null,
  }));
  await db.insert(depots).values(depotRows).onConflictDoNothing({ target: depots.bpcCode });

  // Pumps — 5 across pilot districts. Cumilla #042 owned by pump_owner.
  const pumpsData = [
    { code: "CUM-042", name: "Cumilla #042", district: "Cumilla", upazila: "Cumilla Sadar", lat: 23.4570, lng: 91.1830, owner: "pump_owner", score: 96 },
    { code: "MYM-017", name: "Mymensingh #017", district: "Mymensingh", upazila: "Mymensingh Sadar", lat: 24.7470, lng: 90.4203, score: 88 },
    { code: "KHL-031", name: "Khulna #031", district: "Khulna", upazila: "Khulna Sadar", lat: 22.8456, lng: 89.5403, score: 92 },
    { code: "SYL-009", name: "Sylhet #009", district: "Sylhet", upazila: "Sylhet Sadar", lat: 24.8949, lng: 91.8687, score: 78 },
    { code: "RNG-022", name: "Rangpur #022", district: "Rangpur", upazila: "Rangpur Sadar", lat: 25.7439, lng: 89.2752, score: 84 },
  ];
  const pumpRows = pumpsData.map((p) => ({
    id: deterministicId(`pump:${p.code}`),
    bpcCode: p.code,
    name: p.name,
    ownerUserId: p.owner ? deterministicId(`user:${p.owner}`) : null,
    district: p.district,
    upazila: p.upazila,
    geoLat: p.lat,
    geoLng: p.lng,
    status: "active" as const,
    complianceScore: p.score,
  }));
  await db.insert(pumps).values(pumpRows).onConflictDoNothing({ target: pumps.bpcCode });

  // Tankers
  const tankersData = [
    { plate: "DHA-T-1042", capacity: 22000, gps: "gps-1042", status: "in_transit" },
    { plate: "DHA-T-1188", capacity: 18000, gps: "gps-1188", status: "loading" },
    { plate: "CHT-T-2017", capacity: 22000, gps: "gps-2017", status: "discharging" },
    { plate: "KHL-T-0884", capacity: 18000, gps: "gps-0884", status: "idle" },
  ] as const;
  const tankerRows = tankersData.map((t) => ({
    id: deterministicId(`tanker:${t.plate}`),
    plate: t.plate,
    capacityL: t.capacity,
    gpsDeviceId: t.gps,
    status: t.status,
  }));
  await db.insert(tankers).values(tankerRows).onConflictDoNothing({ target: tankers.plate });

  // 3 active dispatches
  const dispatchData = [
    { tanker: "DHA-T-1042", depot: "DEP-CTG-PATENGA", pump: "CUM-042", fuel: "diesel", vol: 22000, status: "in_transit", arc: "ARC-2026-04-A1B2C3D4", offset: 0 },
    { tanker: "CHT-T-2017", depot: "DEP-DHA-FATULLAH", pump: "KHL-031", fuel: "petrol", vol: 18000, status: "discharging", arc: "ARC-2026-04-E5F6G7H8", offset: 0.4 },
    { tanker: "DHA-T-1188", depot: "DEP-DHA-FATULLAH", pump: "MYM-017", fuel: "diesel", vol: 22000, status: "loading", arc: "ARC-2026-04-I9J0K1L2", offset: 0.1 },
  ] as const;
  const dispatchRows = dispatchData.map((d) => ({
    id: deterministicId(`dispatch:${d.arc}`),
    depotId: deterministicId(`depot:${d.depot}`),
    tankerId: deterministicId(`tanker:${d.tanker}`),
    pumpId: deterministicId(`pump:${d.pump}`),
    fuelType: d.fuel,
    volumeL: d.vol,
    arcCode: d.arc,
    dispatchedAt: daysAgo(d.offset),
    expectedArrivalAt: daysAgo(-0.1),
    status: d.status,
  }));
  await db.insert(depotDispatches).values(dispatchRows).onConflictDoNothing({ target: depotDispatches.arcCode });

  // 5 closed pump_receipts (historical)
  const closedReceipts = Array.from({ length: 5 }, (_, i) => ({
    id: deterministicId(`receipt:${i}`),
    dispatchId: dispatchRows[i % dispatchRows.length].id,
    pumpId: pumpRows[i % pumpRows.length].id,
    receivedVolumeL: 18000 + Math.round(Math.random() * 4000),
    receivedAt: daysAgo(2 + i),
    photoPreUrl: `seed://receipt-pre-${i}`,
    photoPostUrl: `seed://receipt-post-${i}`,
    signedByUserId: deterministicId(`user:depot_manager`),
  }));
  await db.insert(pumpReceipts).values(closedReceipts).onConflictDoNothing({ target: pumpReceipts.id });

  // 20 GPS pings on the in-transit dispatch (synthetic Khulna→Cumilla path)
  const inTransitTanker = deterministicId(`tanker:DHA-T-1042`);
  const pingRows = Array.from({ length: 20 }, (_, i) => {
    const t = i / 20;
    return {
      id: deterministicId(`ping:${i}`),
      tankerId: inTransitTanker,
      lat: 22.85 + (23.46 - 22.85) * t,
      lng: 89.54 + (91.18 - 89.54) * t,
      speed: 40 + Math.random() * 30,
      heading: 75 + Math.random() * 10,
      capturedAt: new Date(Date.now() - (20 - i) * 6 * 60_000),
    };
  });
  await db.insert(tankerGpsPings).values(pingRows).onConflictDoNothing({ target: tankerGpsPings.id });

  console.log(`  ✓ ${depotRows.length} depots, ${pumpRows.length} pumps, ${tankerRows.length} tankers, ${dispatchRows.length} dispatches, ${closedReceipts.length} receipts, ${pingRows.length} GPS pings`);
}

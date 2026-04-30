/* eslint-disable no-console */
import { db } from "../client";
import { offices, issuanceTerminals } from "../schema";
import { deterministicId } from "./helpers";

export async function seedOfficesAndTerminals() {
  console.log("[03] Seeding offices + issuance terminals…");

  const officeRows = [
    { kind: "bpc_hq", name: "BPC HQ Dhaka", district: "Dhaka", upazila: "Motijheel", lat: 23.7299, lng: 90.4181 },
    { kind: "bpc_hq", name: "BPC Eastern Region", district: "Chattogram", upazila: "Patenga", lat: 22.2400, lng: 91.7900 },
    { kind: "dc",     name: "DC Office Cumilla", district: "Cumilla", upazila: "Cumilla Sadar", lat: 23.4500, lng: 91.1900 },
    { kind: "dc",     name: "DC Office Bogura", district: "Bogura", upazila: "Bogura Sadar", lat: 24.8500, lng: 89.3700 },
    { kind: "uno",    name: "UNO Cumilla Sadar", district: "Cumilla", upazila: "Cumilla Sadar", lat: 23.4700, lng: 91.1800 },
    { kind: "uao",    name: "UAO Mymensingh", district: "Mymensingh", upazila: "Mymensingh Sadar", lat: 24.7470, lng: 90.4203 },
    { kind: "ufo",    name: "UFO Khulna", district: "Khulna", upazila: "Paikgachha", lat: 22.6000, lng: 89.3300 },
    { kind: "issuance_terminal", name: "Dhaka Union Digital Center #1", district: "Dhaka", upazila: "Mirpur", lat: 23.8050, lng: 90.3680 },
  ] as const;

  const rows = officeRows.map((o, i) => ({
    id: deterministicId(`office:${o.name}`),
    kind: o.kind,
    name: o.name,
    district: o.district,
    upazila: o.upazila,
    geoLat: o.lat,
    geoLng: o.lng,
  }));

  await db.insert(offices).values(rows).onConflictDoNothing({ target: offices.id });

  // 4 issuance terminals
  const terminals = [
    { officeId: rows[7].id, hsmId: "hsm-dha-01" },
    { officeId: rows[2].id, hsmId: "hsm-cum-01" },
    { officeId: rows[5].id, hsmId: "hsm-mym-01" },
    { officeId: rows[6].id, hsmId: "hsm-khl-01" },
  ];
  const tRows = terminals.map((t, i) => ({
    id: deterministicId(`terminal:${t.hsmId}`),
    officeId: t.officeId,
    hsmId: t.hsmId,
    status: "active" as const,
  }));
  await db.insert(issuanceTerminals).values(tRows).onConflictDoNothing({ target: issuanceTerminals.id });

  console.log(`  ✓ ${rows.length} offices, ${tRows.length} terminals`);
}

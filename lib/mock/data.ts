/* ─────────────────────────────────────────────────────────────
 * NSFS — Mock data for dashboards
 * Replace with real Supabase queries when DB is wired.
 * ───────────────────────────────────────────────────────────── */

import type {
  AnomalyAlert, DepotDispatch, FuelCard, Pump, Purpose, ReconciliationRecord,
  Sale, Tanker, User, Vehicle, Wallet, SystemConfig,
} from "@/lib/types";

/* Time-series helpers */
const today = new Date();
const daysAgo = (n: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  return d.toISOString();
};

/* ─── Time-series sales for charts ───────────────────────────── */
export const salesByDay = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(Date.now() - (29 - i) * 86400_000).toLocaleDateString("en-CA"),
  petrol: 380_000 + Math.round(Math.random() * 80_000),
  octane: 220_000 + Math.round(Math.random() * 60_000),
  diesel: 950_000 + Math.round(Math.random() * 200_000),
  cng: 180_000 + Math.round(Math.random() * 50_000),
  kerosene: 45_000 + Math.round(Math.random() * 15_000),
}));

export const revenueByDay = salesByDay.map((d) => ({
  date: d.date,
  fee: Math.round((d.petrol + d.octane + d.diesel + d.cng + d.kerosene) * 0.10 / 30),
  cardSales: 18000 + Math.round(Math.random() * 12000),
  subsidyOut: Math.round((d.diesel * 0.4 + d.kerosene * 0.5) * 8),
}));

export const salesByDistrict = [
  { district: "Dhaka", litres: 8_650_000, color: "#0E7A3C" },
  { district: "Chattogram", litres: 5_120_000, color: "#1B8B4A" },
  { district: "Khulna", litres: 2_180_000, color: "#2EA15A" },
  { district: "Rajshahi", litres: 1_980_000, color: "#3FB46A" },
  { district: "Sylhet", litres: 1_540_000, color: "#52C77B" },
  { district: "Barishal", litres: 1_120_000, color: "#65DA8C" },
  { district: "Rangpur", litres: 1_460_000, color: "#78ED9D" },
  { district: "Mymensingh", litres: 1_280_000, color: "#8BFFAE" },
];

export const salesByFuelType = [
  { name: "Diesel", value: 28_500_000, color: "#0E7A3C" },
  { name: "Petrol", value: 11_400_000, color: "#3FB46A" },
  { name: "Octane", value: 6_600_000, color: "#65DA8C" },
  { name: "CNG", value: 5_400_000, color: "#F2A60E" },
  { name: "Kerosene", value: 1_350_000, color: "#D32F2F" },
];

export const salesByVehicleType = [
  { type: "Motorcycle", litres: 4_800_000 },
  { type: "Private car", litres: 11_200_000 },
  { type: "CNG/Auto", litres: 5_200_000 },
  { type: "LCV", litres: 6_400_000 },
  { type: "Truck", litres: 14_500_000 },
  { type: "Bus", litres: 9_800_000 },
  { type: "Tractor", litres: 1_400_000 },
];

export const topAnomalousPumps = [
  { pump: "Cumilla #042", score: 0.94, district: "Cumilla" },
  { pump: "Sylhet #017", score: 0.89, district: "Sylhet" },
  { pump: "Rangpur #008", score: 0.83, district: "Rangpur" },
  { pump: "Dhaka-N #210", score: 0.78, district: "Dhaka" },
  { pump: "Khulna #056", score: 0.72, district: "Khulna" },
];

/* ─── National KPIs (dashboard hero) ─────────────────────────── */
export const nationalKpis = {
  fuelToday: 5_240_000,           // litres
  feeRevenueToday: 524_000,        // taka
  cardsIssuedToday: 28_400,
  activeVehicles: 9_840_000,
  anomalyOpen: 412,
  reconFailedPumps: 17,
  subsidyDisbursedMtd: 84_000_000_000, // taka (84 crore)
  feeRevenueMtd: 1_580_000_00,         // 15.8 crore
  netTreasuryYtd: 9_240_000_000_0,     // 924 crore
  pumpUptimePct: 0.984,
  tankerOnTimePct: 0.961,
};

/* ─── Pumps ──────────────────────────────────────────────────── */
export const pumps: Pump[] = [
  { id: "p1", bpcCode: "DHA-N-210", ownerUserId: "u-owner-1", district: "Dhaka", upazila: "Mirpur", status: "active", complianceScore: 96 },
  { id: "p2", bpcCode: "DHA-S-188", ownerUserId: "u-owner-1", district: "Dhaka", upazila: "Dhanmondi", status: "active", complianceScore: 92 },
  { id: "p3", bpcCode: "CHT-211", ownerUserId: "u-owner-2", district: "Chattogram", upazila: "Pahartali", status: "active", complianceScore: 98 },
  { id: "p4", bpcCode: "CUM-042", ownerUserId: "u-owner-3", district: "Cumilla", upazila: "Sadar", status: "suspended", complianceScore: 64 },
  { id: "p5", bpcCode: "SYL-017", ownerUserId: "u-owner-4", district: "Sylhet", upazila: "Sadar", status: "active", complianceScore: 78 },
];

/* ─── Wallet & Sales for sample customer ─────────────────────── */
export const sampleCustomer: User = {
  id: "u-karim",
  name: "Karim Hasan",
  phone: "+8801711234567",
  email: "karim@example.com",
  status: "active",
  roles: ["vehicle_owner"],
};

export const sampleWallet: Wallet = {
  id: "w-1",
  userId: "u-karim",
  balanceTaka: 250.40,
};

export const sampleCard: FuelCard = {
  id: "c-1",
  cardId8: "12345678",
  userId: "u-karim",
  hasNfc: true,
  hasPrinted: true,
  state: "active",
  issuedAt: daysAgo(120),
  expiresAt: new Date(Date.now() + 5 * 365 * 86400_000).toISOString(),
};

export const sampleVehicles: Vehicle[] = [
  { id: "v-1", brtaRegNo: "DHAKA-METRO-LA-12-3456", plate: "DHA-LA-12-3456", ownerUserId: "u-karim", type: "motorcycle", engineCc: 125, status: "active", allowanceL: 30 },
  { id: "v-2", brtaRegNo: "DHAKA-METRO-GA-11-2345", plate: "DHA-GA-11-2345", ownerUserId: "u-karim", type: "private_car", engineCc: 1500, status: "active", allowanceL: 60 },
];

export const samplePurposes: Purpose[] = [
  { id: "pp-1", userId: "u-karim", kind: "irrigation", refDocUrl: "khatian://4242", approvedByOfficerId: "uao-cumilla-1", approvedAt: daysAgo(30), allowanceL: 60, validFrom: daysAgo(30), validTo: daysAgo(-90), status: "approved" },
];

export const sampleSales: Sale[] = Array.from({ length: 14 }, (_, i) => ({
  id: `s-${i + 1}`,
  pumpId: ["p1", "p2", "p3"][i % 3],
  pumpName: ["Dhaka-N #210", "Dhaka-S #188", "Chattogram #211"][i % 3],
  fuelCardId: "c-1",
  cardId8: "12345678",
  fuelType: (i % 3 === 1 ? "octane" : "petrol") as Sale["fuelType"],
  litres: 5 + Math.round(Math.random() * 20),
  takaCharged: 600 + Math.round(Math.random() * 1500),
  takaSubsidy: Math.round(Math.random() * 80),
  feeTaka: 0.10,
  entryMethod: ["nfc", "qr", "manual"][i % 3] as Sale["entryMethod"],
  status: "recorded",
  quotaStatus: i === 3 ? "exceeded" : "within",
  dispensedAt: daysAgo(i),
}));

/* ─── Pump-side mock state ──────────────────────────────────── */
export const pumpTodayKpis = {
  salesCount: 247,
  litres: 4_850,
  feeCollected: 24.7,
  unsynced: 0,
  reconStatus: "ok" as const,
};

export const pumpHourlySales = Array.from({ length: 12 }, (_, i) => ({
  hour: `${String(8 + i).padStart(2, "0")}:00`,
  litres: 200 + Math.round(Math.random() * 500),
}));

/* ─── Depot mock state ──────────────────────────────────────── */
export const depotStock = [
  { fuelType: "Diesel", capacityL: 1_500_000, currentL: 980_000 },
  { fuelType: "Petrol", capacityL: 800_000, currentL: 412_000 },
  { fuelType: "Octane", capacityL: 600_000, currentL: 488_000 },
  { fuelType: "Kerosene", capacityL: 400_000, currentL: 122_000 },
];

export const tankers: Tanker[] = [
  { id: "tn-1", plate: "DHA-T-1042", capacityL: 22_000, gpsDeviceId: "gps-1042", status: "in_transit" },
  { id: "tn-2", plate: "DHA-T-1188", capacityL: 18_000, gpsDeviceId: "gps-1188", status: "loading" },
  { id: "tn-3", plate: "CHT-T-2017", capacityL: 22_000, gpsDeviceId: "gps-2017", status: "discharging" },
  { id: "tn-4", plate: "KHL-T-0884", capacityL: 18_000, gpsDeviceId: "gps-0884", status: "idle" },
];

export const dispatches: DepotDispatch[] = [
  { id: "d-1", depotId: "dp-1", tankerId: "tn-1", pumpId: "p1", fuelType: "Diesel", volumeL: 22_000, arcCode: "ARC-2026-04-A1B2C3D4", dispatchedAt: daysAgo(0), expectedArrivalAt: daysAgo(-0.1), status: "in_transit" },
  { id: "d-2", depotId: "dp-1", tankerId: "tn-3", pumpId: "p3", fuelType: "Petrol", volumeL: 18_000, arcCode: "ARC-2026-04-E5F6G7H8", dispatchedAt: daysAgo(0.4), expectedArrivalAt: daysAgo(0), status: "discharging" },
  { id: "d-3", depotId: "dp-1", tankerId: "tn-2", pumpId: "p2", fuelType: "Diesel", volumeL: 22_000, arcCode: "ARC-2026-04-I9J0K1L2", dispatchedAt: daysAgo(0.1), expectedArrivalAt: daysAgo(-0.5), status: "loading" },
];

/* ─── Anomalies ──────────────────────────────────────────────── */
export const anomalies: AnomalyAlert[] = [
  { id: "a-1", subjectType: "pump", subjectId: "p4", subjectLabel: "Cumilla #042", score: 0.94, ruleIds: ["recon.variance>1%", "ai.cluster"], status: "open", openedAt: daysAgo(0.2) },
  { id: "a-2", subjectType: "user", subjectId: "u-9988", subjectLabel: "Card 99887766 (Dhaka)", score: 0.86, ruleIds: ["geo.spread", "freq.>3sigma"], status: "in_review", openedAt: daysAgo(1.2) },
  { id: "a-3", subjectType: "tanker", subjectId: "tn-1", subjectLabel: "Tanker DHA-T-1042", score: 0.71, ruleIds: ["route.deviation"], status: "open", openedAt: daysAgo(2.4) },
  { id: "a-4", subjectType: "pump", subjectId: "p5", subjectLabel: "Sylhet #017", score: 0.89, ruleIds: ["recon.variance>0.3%"], status: "open", openedAt: daysAgo(0.5) },
];

/* ─── Reconciliation records ─────────────────────────────────── */
export const recons: ReconciliationRecord[] = [
  { id: "r-1", pumpId: "p1", date: daysAgo(0).slice(0, 10), dipstickOpen: 940_000, dipstickClose: 920_000, totalizerOpen: 1_220_000, totalizerClose: 1_240_080, recordedSalesL: 20_000, varianceL: 80, variancePct: 0.004, status: "ok" },
  { id: "r-2", pumpId: "p4", date: daysAgo(0).slice(0, 10), dipstickOpen: 800_000, dipstickClose: 770_000, totalizerOpen: 1_400_000, totalizerClose: 1_429_500, recordedSalesL: 30_000, varianceL: -500, variancePct: -0.0166, status: "suspended" },
  { id: "r-3", pumpId: "p5", date: daysAgo(0).slice(0, 10), dipstickOpen: 600_000, dipstickClose: 580_000, totalizerOpen: 980_000, totalizerClose: 1_000_180, recordedSalesL: 20_000, varianceL: 180, variancePct: 0.009, status: "flagged" },
];

/* ─── Approval queue (UAO) ───────────────────────────────────── */
export const purposeApplications = [
  { id: "pa-1", userName: "Mohammad Rahman", nidLast4: "8842", purposeKind: "irrigation", landAcres: 2.5, district: "Cumilla", upazila: "Sadar", submittedAt: daysAgo(1), status: "pending" },
  { id: "pa-2", userName: "Salma Begum", nidLast4: "1294", purposeKind: "fishing", boatLicense: "MF-BD-9988", district: "Khulna", upazila: "Paikgachha", submittedAt: daysAgo(2), status: "pending" },
  { id: "pa-3", userName: "Faruk Ahmed", nidLast4: "3367", purposeKind: "generator", kw: 25, district: "Dhaka", upazila: "Savar", submittedAt: daysAgo(3), status: "pending" },
  { id: "pa-4", userName: "Aminul Islam", nidLast4: "5521", purposeKind: "irrigation", landAcres: 1.0, district: "Bogura", upazila: "Sherpur", submittedAt: daysAgo(0.4), status: "pending" },
];

/* ─── System config (admin-tunable) ──────────────────────────── */
export const systemConfig: SystemConfig = {
  perRefuelFeeBdt: 0.10,
  feeAllocation: { treasury: 0.06, pump: 0.02, om: 0.02 },
  printedCardPrice: 50,
  nfcCardPrice: 500,
  nfcReplacementFirst: 200,
  nfcReplacementSubsequent: 500,
  expressCourier: 200,
  birthCertCardPrice: 100,
  vehicleAllowances: {
    motorcycle: 30, private_car: 60, cng_rickshaw: 60,
    lcv: 90, bus: 800, truck: 600, tractor: 80,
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

/* ─── Audit log entries (signed ledger sample) ───────────────── */
export const auditLog = [
  { id: "al-1", actor: "S. Karim (BPC Pricing Officer)", action: "pricing.edit.fee", target: "perRefuelFeeBdt", before: 0.05, after: 0.10, ip: "203.81.x.x", at: daysAgo(0.1) },
  { id: "al-2", actor: "F. Rahman (Super Admin)", action: "roles.manage", target: "Inspector", before: "5 perms", after: "6 perms", ip: "203.81.x.y", at: daysAgo(0.5) },
  { id: "al-3", actor: "A. Hossain (DC Cumilla)", action: "pumps.suspend", target: "Cumilla #042", before: "active", after: "suspended", ip: "10.0.x.z", at: daysAgo(1.0) },
  { id: "al-4", actor: "DPO Office", action: "pii.read.raw", target: "User u-9988 (NID)", before: null, after: "viewed (case #C-2026-117)", ip: "10.0.y.x", at: daysAgo(2.0) },
];

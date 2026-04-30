/* ─────────────────────────────────────────────────────────────
 * NSFS — Domain types (mirror the Plan.md data model)
 * ───────────────────────────────────────────────────────────── */

export type RoleCode =
  | "super_admin"
  | "platform_engineer"
  | "security_auditor"
  | "dpo"
  | "energy_secretary"
  | "bpc_chairman"
  | "bpc_ops_director"
  | "bpc_region_director"
  | "bpc_pricing_officer"
  | "bpc_audit_officer"
  | "dc"
  | "uno"
  | "uao"
  | "ufo"
  | "inspector"
  | "brta_officer"
  | "nid_officer"
  | "depot_manager"
  | "depot_dispatcher"
  | "depot_loader"
  | "depot_auditor"
  | "pump_owner"
  | "pump_manager"
  | "pump_cashier"
  | "pump_attendant"
  | "vehicle_owner"
  | "citizen"
  | "household_head";

/** Top-level dashboard tier groupings (drives sidebar). */
export type DashboardTier = "admin" | "gov" | "depot" | "pump" | "customer";

export interface Role {
  id: string;
  code: RoleCode;
  name: string;
  scopeType: "national" | "regional" | "district" | "upazila" | "pump" | "depot" | "entity";
  parentRoleId?: string;
  description?: string;
  userCount?: number;
}

export interface Permission {
  id: string;
  code: string;          // e.g. "sales.read.national"
  resource: string;      // e.g. "sales"
  action: string;        // e.g. "read.national"
  description?: string;
}

export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string;
  nidHash?: string;
  status: "active" | "disabled";
  roles: RoleCode[];
  avatarUrl?: string;
}

/* ─── Card / Pass ─────────────────────────────────────────── */
export type CardState = "active" | "frozen" | "revoked_user" | "revoked_system" | "expired";

export interface FuelCard {
  id: string;
  cardId8: string;            // 8-digit
  userId: string;
  hasNfc: boolean;
  hasPrinted: boolean;
  state: CardState;
  stateReason?: string;
  issuedAt: string;
  expiresAt?: string;
}

/* ─── Vehicle / Purpose ───────────────────────────────────── */
export type VehicleType =
  | "motorcycle"
  | "private_car"
  | "cng_rickshaw"
  | "lcv"
  | "bus"
  | "truck"
  | "tractor";

export interface Vehicle {
  id: string;
  brtaRegNo: string;
  plate: string;
  ownerUserId: string;
  type: VehicleType;
  engineCc: number;
  status: "active" | "transferred" | "scrapped";
  allowanceL: number;
}

export type PurposeKind = "irrigation" | "fishing" | "generator" | "household_cooking";

export interface Purpose {
  id: string;
  userId: string;
  kind: PurposeKind;
  refDocUrl?: string;
  geoPin?: { lat: number; lng: number };
  approvedByOfficerId?: string;
  approvedAt?: string;
  allowanceL: number;
  validFrom: string;
  validTo: string;
  status: "pending" | "approved" | "rejected" | "expired";
}

/* ─── Wallet / Sale ───────────────────────────────────────── */
export interface Wallet {
  id: string;
  userId: string;
  balanceTaka: number;
}

export type EntryMethod = "nfc" | "qr" | "manual";
export type SaleStatus = "recorded" | "provisional" | "suspended";
export type QuotaStatus = "within" | "exceeded";

export interface Sale {
  id: string;
  pumpId: string;
  pumpName: string;
  fuelCardId: string;
  cardId8: string;
  fuelType: "petrol" | "octane" | "diesel" | "cng" | "kerosene";
  litres: number;
  takaCharged: number;
  takaSubsidy: number;
  feeTaka: number;
  entryMethod: EntryMethod;
  status: SaleStatus;
  quotaStatus: QuotaStatus;
  dispensedAt: string;
}

/* ─── Supply chain ────────────────────────────────────────── */
export interface Pump {
  id: string;
  bpcCode: string;
  ownerUserId: string;
  district: string;
  upazila: string;
  status: "active" | "suspended" | "pending";
  complianceScore: number;
}

export interface Depot {
  id: string;
  bpcCode: string;
  district: string;
  managerUserId: string;
}

export interface Tanker {
  id: string;
  plate: string;
  capacityL: number;
  gpsDeviceId: string;
  status: "idle" | "loading" | "in_transit" | "discharging";
}

export type DispatchStatus = "loading" | "in_transit" | "discharging" | "discharged" | "closed" | "alerted";

export interface DepotDispatch {
  id: string;
  depotId: string;
  tankerId: string;
  pumpId: string;
  fuelType: string;
  volumeL: number;
  arcCode: string;
  dispatchedAt: string;
  expectedArrivalAt: string;
  status: DispatchStatus;
}

/* ─── Audits / Anomalies ──────────────────────────────────── */
export interface ReconciliationRecord {
  id: string;
  pumpId: string;
  date: string;
  dipstickOpen: number;
  dipstickClose: number;
  totalizerOpen: number;
  totalizerClose: number;
  recordedSalesL: number;
  varianceL: number;
  variancePct: number;
  status: "ok" | "flagged" | "suspended";
}

export interface AnomalyAlert {
  id: string;
  subjectType: "user" | "pump" | "tanker";
  subjectId: string;
  subjectLabel: string;
  score: number;
  ruleIds: string[];
  status: "open" | "in_review" | "dismissed" | "actioned";
  openedAt: string;
}

/* ─── Pricing / Config ────────────────────────────────────── */
export interface SystemConfig {
  perRefuelFeeBdt: number;
  feeAllocation: { treasury: number; pump: number; om: number };
  printedCardPrice: number;
  nfcCardPrice: number;
  nfcReplacementFirst: number;
  nfcReplacementSubsequent: number;
  expressCourier: number;
  birthCertCardPrice: number;
  vehicleAllowances: Record<VehicleType, number>;
  purposeFormulas: Record<PurposeKind, string>;
  anomalyThresholds: { overusePct: number; geoSpreadKm: number; freqPerDay: number };
  reconFlagPct: number;
  reconSuspendPct: number;
  inspectorCoveragePctPerDay: number;
}

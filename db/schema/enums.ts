import { pgEnum } from "drizzle-orm/pg-core";

export const userStatusEnum = pgEnum("user_status", ["active", "disabled"]);
export const idBasisEnum = pgEnum("id_basis", ["nid", "birth_cert"]);
export const scopeTypeEnum = pgEnum("scope_type", [
  "national", "regional", "district", "upazila", "pump", "depot", "entity",
]);

export const cardStateEnum = pgEnum("card_state", [
  "active", "frozen", "revoked_user", "revoked_system", "expired",
]);
export const cardOrderStatusEnum = pgEnum("card_order_status", [
  "pending_payment", "paid", "in_production", "ready_pickup", "shipped", "delivered", "cancelled",
]);
export const cardOrderKindEnum = pgEnum("card_order_kind", ["printed", "nfc", "nfc_express", "replacement"]);

export const vehicleTypeEnum = pgEnum("vehicle_type", [
  "motorcycle", "private_car", "cng_rickshaw", "lcv", "bus", "truck", "tractor",
]);
export const vehicleStatusEnum = pgEnum("vehicle_status", ["active", "transferred", "scrapped"]);

export const purposeKindEnum = pgEnum("purpose_kind", [
  "irrigation", "fishing", "generator", "household_cooking",
]);
export const purposeStatusEnum = pgEnum("purpose_status", ["pending", "approved", "rejected", "expired"]);

export const walletEventKindEnum = pgEnum("wallet_event_kind", [
  "topup", "topup_seed", "sale_debit", "subsidy_credit", "fee_debit", "refund", "adjustment",
]);

export const entryMethodEnum = pgEnum("entry_method", ["nfc", "qr", "manual"]);
export const saleStatusEnum = pgEnum("sale_status", ["recorded", "provisional", "suspended"]);
export const quotaStatusEnum = pgEnum("quota_status", ["within", "exceeded"]);
export const fuelTypeEnum = pgEnum("fuel_type", ["petrol", "octane", "diesel", "cng", "kerosene"]);

export const pumpStatusEnum = pgEnum("pump_status", ["active", "suspended", "pending"]);
export const tankerStatusEnum = pgEnum("tanker_status", ["idle", "loading", "in_transit", "discharging"]);
export const dispatchStatusEnum = pgEnum("dispatch_status", [
  "loading", "in_transit", "discharging", "discharged", "closed", "alerted",
]);

export const reconStatusEnum = pgEnum("recon_status", ["ok", "flagged", "suspended"]);
export const anomalyStatusEnum = pgEnum("anomaly_status", ["open", "in_review", "dismissed", "actioned"]);
export const anomalySubjectTypeEnum = pgEnum("anomaly_subject_type", ["user", "pump", "tanker"]);

export const complaintStatusEnum = pgEnum("complaint_status", ["open", "in_progress", "resolved", "rejected"]);
export const sanctionKindEnum = pgEnum("sanction_kind", [
  "warn", "quota_revoke", "card_suspend", "user_disable", "pump_suspend", "ban",
]);

export const officeKindEnum = pgEnum("office_kind", [
  "bpc_hq", "depot", "dc", "uno", "uao", "ufo", "brta", "nid", "issuance_terminal",
]);

export const issuanceTerminalStatusEnum = pgEnum("issuance_terminal_status", [
  "active", "offline", "decommissioned",
]);

export const cardRequestKindEnum = pgEnum("card_request_kind", ["restore", "replacement"]);
export const cardRequestStatusEnum = pgEnum("card_request_status", [
  "pending", "approved", "rejected", "fulfilled",
]);

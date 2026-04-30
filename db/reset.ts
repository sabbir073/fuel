/* eslint-disable no-console */
import "./bootstrap-env";

import postgres from "postgres";

const directUrl = process.env.DIRECT_URL;
if (!directUrl) throw new Error("DIRECT_URL is required for reset");

const TABLES_DROP_ORDER = [
  // dependents first
  "subsidy_disbursements", "jerry_can_sale_evidence", "sales",
  "wallet_events", "quota_states", "wallets",
  "card_requests", "card_orders", "revocation_list", "fuel_cards",
  "purposes", "vehicles",
  "tanker_gps_pings", "pump_receipts", "depot_dispatches", "tankers", "pumps", "depots",
  "complaints", "sanctions", "anomaly_alerts", "inspector_audits", "reconciliation_records",
  "audit_events",
  "user_roles", "role_permissions", "permissions", "roles",
  "issuance_terminals", "offices",
  "pricing_history", "notices", "system_config",
  "sessions", "accounts", "verification_tokens",
  "users",
];

const ENUMS_DROP = [
  "user_status", "id_basis", "scope_type",
  "card_state", "card_order_status", "card_order_kind", "card_request_kind", "card_request_status",
  "vehicle_type", "vehicle_status",
  "purpose_kind", "purpose_status",
  "wallet_event_kind",
  "entry_method", "sale_status", "quota_status", "fuel_type",
  "pump_status", "tanker_status", "dispatch_status",
  "recon_status", "anomaly_status", "anomaly_subject_type",
  "complaint_status", "sanction_kind",
  "office_kind", "issuance_terminal_status",
];

async function main() {
  const sql = postgres(directUrl!, { max: 1 });
  console.log("🧨 Dropping NSFS schema (idempotent)…");

  for (const t of TABLES_DROP_ORDER) {
    await sql.unsafe(`drop table if exists "${t}" cascade`);
  }
  for (const e of ENUMS_DROP) {
    await sql.unsafe(`drop type if exists "${e}" cascade`);
  }
  // Drop drizzle's bookkeeping schema so migrate runs from zero.
  await sql.unsafe('drop schema if exists "drizzle" cascade');

  await sql.end();
  console.log("✅ Reset complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Reset failed:", err);
  process.exit(1);
});

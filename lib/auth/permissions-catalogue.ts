/** Comprehensive permission catalogue for NSFS.
 *
 *  Every meaningful action in the system has a permission code. The catalogue
 *  is the canonical source of truth — the database `permissions` table is
 *  seeded from this on every `db:seed` run and on demand from the admin UI.
 *
 *  Adding a new permission:
 *    1. Add a new entry to this list with a clear description.
 *    2. Reference the code from the relevant mutation via `require(code)`.
 *    3. Run the permission-seeder ("Sync from catalogue" button on
 *       /admin/roles) to insert the row into the DB.
 *    4. Grant the permission to relevant roles via the admin UI.
 */

export type PermissionEntry = {
  code: string;
  category: PermissionCategory;
  description: string;
};

export type PermissionCategory =
  | "Sales"
  | "Pricing"
  | "Cards"
  | "Card orders"
  | "Card requests"
  | "Vehicles"
  | "Purposes"
  | "Wallet"
  | "Pumps"
  | "Depots"
  | "Tankers"
  | "Dispatches"
  | "Anomaly"
  | "Audits"
  | "Sanctions"
  | "Reports"
  | "System"
  | "Users"
  | "Roles"
  | "Data protection"
  | "Reconciliation";

/* ─── The catalogue ───────────────────────────────────────── */

export const PERMISSION_CATALOGUE: PermissionEntry[] = [
  // ── Sales ─────────────────────────────────────────────────
  { code: "sales.read.national", category: "Sales", description: "View national sales aggregates and KPIs." },
  { code: "sales.read.regional", category: "Sales", description: "View regional (multi-district) sales aggregates." },
  { code: "sales.read.district", category: "Sales", description: "View sales aggregates within a district." },
  { code: "sales.read.upazila",  category: "Sales", description: "View sales aggregates within an upazila." },
  { code: "sales.read.pump",     category: "Sales", description: "View sales for pumps under your authority." },
  { code: "sales.read.own",      category: "Sales", description: "View your own refuels (the customer view)." },
  { code: "sales.export.pdf",    category: "Sales", description: "Export sales reports as PDF." },
  { code: "sales.export.docx",   category: "Sales", description: "Export sales reports as DOCX." },
  { code: "sales.export.xlsx",   category: "Sales", description: "Export sales reports as XLSX." },
  { code: "sales.record",        category: "Sales", description: "Record a refuel transaction at a pump (attendant tablet)." },

  // ── Pricing & subsidy ─────────────────────────────────────
  { code: "pricing.read",                   category: "Pricing", description: "View the live system_config and pricing dashboard." },
  { code: "pricing.edit.fee",               category: "Pricing", description: "Edit the per-refuel fee value." },
  { code: "pricing.edit.card-price",        category: "Pricing", description: "Edit printed/NFC/express card prices." },
  { code: "pricing.edit.subsidy",           category: "Pricing", description: "Edit subsidy parameters (fee allocation, treasury share)." },
  { code: "pricing.edit.quota-allowance",   category: "Pricing", description: "Edit the per-vehicle-type allowance map and per-user quota overrides." },
  { code: "pricing.history.read",           category: "Pricing", description: "View the pricing-history audit ribbon." },

  // ── Cards (citizen + admin) ───────────────────────────────
  { code: "cards.read.own",       category: "Cards", description: "View your own fuel card." },
  { code: "cards.read.all",       category: "Cards", description: "Look up any card by 8-digit ID across the system." },
  { code: "cards.issue",          category: "Cards", description: "Issue a card from an issuance terminal." },
  { code: "cards.encode",         category: "Cards", description: "Encode an NFC chip with the signed payload." },
  { code: "cards.generate.own",   category: "Cards", description: "Self-generate a digital fuel card during signup or later." },
  { code: "cards.freeze.own",     category: "Cards", description: "Customer-side temporary freeze on their own card." },
  { code: "cards.unfreeze.own",   category: "Cards", description: "Customer-side unfreeze of their own card." },
  { code: "cards.revoke.own",     category: "Cards", description: "Customer-side revoke (reports lost/stolen)." },
  { code: "cards.revoke.system",  category: "Cards", description: "System-side admin revoke / freeze of any card." },
  { code: "cards.replace",        category: "Cards", description: "Request a replacement card to be issued." },

  // ── Card orders (printed/NFC delivery pipeline) ───────────
  { code: "cards.orders.create.own",  category: "Card orders", description: "Customer orders a printed/NFC card on their account." },
  { code: "cards.orders.read.all",    category: "Card orders", description: "Admin views all card orders across customers." },
  { code: "cards.orders.manage",      category: "Card orders", description: "Move orders through paid → production → shipped → delivered, attach courier + tracking." },
  { code: "cards.orders.cancel",      category: "Card orders", description: "Cancel a card order; refunds the fee if already paid." },

  // ── Card restore / replacement requests ───────────────────
  { code: "cards.requests.create.own", category: "Card requests", description: "Submit a request to restore or replace your card." },
  { code: "cards.requests.review",     category: "Card requests", description: "Approve or reject restore/replacement requests." },

  // ── Vehicles ──────────────────────────────────────────────
  { code: "vehicles.add.own",       category: "Vehicles", description: "Register a vehicle under your account." },
  { code: "vehicles.read.own",      category: "Vehicles", description: "View your registered vehicles." },
  { code: "vehicles.read.all",      category: "Vehicles", description: "Look up any vehicle (BRTA officer)." },
  { code: "vehicles.update.own",    category: "Vehicles", description: "Edit your vehicle's plate, status, type." },
  { code: "vehicles.remove.own",    category: "Vehicles", description: "Detach a vehicle from your account." },
  { code: "vehicles.transfer.own",  category: "Vehicles", description: "Transfer a vehicle to another user via email/phone." },

  // ── Purposes (irrigation, fishing, generator, kerosene) ──
  { code: "purposes.apply.own",     category: "Purposes", description: "Apply for a non-vehicle fuel purpose." },
  { code: "purposes.remove.own",    category: "Purposes", description: "Withdraw your own pending or rejected application." },
  { code: "purposes.approve",       category: "Purposes", description: "Officer approval (UAO/UFO/admin) of a purpose application." },
  { code: "purposes.reject",        category: "Purposes", description: "Officer rejection of a purpose application." },
  { code: "purposes.read.all",      category: "Purposes", description: "View all purpose applications across users." },

  // ── Wallet ────────────────────────────────────────────────
  { code: "wallet.topup.own",        category: "Wallet", description: "Top up your own wallet via MFS." },
  { code: "wallet.topup.cashier",    category: "Wallet", description: "Cashier credits a customer's wallet from cash/MFS at the pump counter." },
  { code: "wallet.read.own",         category: "Wallet", description: "View your wallet balance and ledger." },
  { code: "wallet.read.all",         category: "Wallet", description: "View any user's wallet (admin/auditor)." },
  { code: "transactions.read.all",   category: "Wallet", description: "View the system-wide transactions ledger." },

  // ── Pumps ─────────────────────────────────────────────────
  { code: "pumps.read.own",        category: "Pumps", description: "View pumps you own or manage." },
  { code: "pumps.read.all",        category: "Pumps", description: "View any pump in the system." },
  { code: "pumps.create",          category: "Pumps", description: "Register a new pump in the BPC catalogue." },
  { code: "pumps.update",          category: "Pumps", description: "Edit a pump's name, code, district, owner." },
  { code: "pumps.delete",          category: "Pumps", description: "Hard-delete a pump (only if zero history)." },
  { code: "pumps.suspend",         category: "Pumps", description: "Suspend a pump from accepting sales." },
  { code: "pumps.activate",        category: "Pumps", description: "Re-activate a suspended pump." },
  { code: "pumps.employees.manage", category: "Pumps", description: "Invite or remove pump staff scoped to a pump you own/manage." },

  // ── Depots ────────────────────────────────────────────────
  { code: "depots.read",       category: "Depots", description: "View depots and their stock." },
  { code: "depots.manage",     category: "Depots", description: "Create / edit / delete depots and assign managers." },

  // ── Tankers ───────────────────────────────────────────────
  { code: "tankers.read",      category: "Tankers", description: "View tanker fleet and live GPS positions." },
  { code: "tankers.create",    category: "Tankers", description: "Register a new tanker." },
  { code: "tankers.update",    category: "Tankers", description: "Edit a tanker's plate, capacity, GPS device id, status." },
  { code: "tankers.delete",    category: "Tankers", description: "Delete a tanker (only if not on a trip and no dispatches)." },
  { code: "tankers.dispatch",  category: "Tankers", description: "Assign a tanker to a dispatch trip." },
  { code: "tankers.gps.read",  category: "Tankers", description: "View tanker GPS pings and history." },

  // ── Dispatches ────────────────────────────────────────────
  { code: "dispatches.create",      category: "Dispatches", description: "Create a new depot → pump dispatch." },
  { code: "dispatches.update",      category: "Dispatches", description: "Mark a dispatch in-transit / loading / discharging." },
  { code: "dispatches.close",       category: "Dispatches", description: "Close a dispatch by recording the pump receipt." },
  { code: "dispatches.read.all",    category: "Dispatches", description: "View all dispatches across the system." },

  // ── Reconciliation ────────────────────────────────────────
  { code: "pumps.recon.submit",  category: "Reconciliation", description: "Submit a daily dipstick + totalizer reconciliation for a pump." },
  { code: "pumps.recon.review",  category: "Reconciliation", description: "Review and override recon outcomes (inspector / DC / admin)." },

  // ── Anomaly ───────────────────────────────────────────────
  { code: "anomaly.read",    category: "Anomaly", description: "View anomaly alerts." },
  { code: "anomaly.review",  category: "Anomaly", description: "Triage and update anomaly status." },
  { code: "anomaly.action",  category: "Anomaly", description: "Take action on anomalies (warn / dismiss / suspend)." },

  // ── Audits ────────────────────────────────────────────────
  { code: "audits.field.submit",  category: "Audits", description: "Submit a field-inspector audit report." },
  { code: "audits.read.all",      category: "Audits", description: "View all field audit reports." },
  { code: "audits.assign",        category: "Audits", description: "Assign field inspectors to specific pumps." },

  // ── Sanctions ─────────────────────────────────────────────
  { code: "sanctions.impose",         category: "Sanctions", description: "Impose a sanction (fine / suspension / disable)." },
  { code: "sanctions.appeal.review",  category: "Sanctions", description: "Review appeals against sanctions." },

  // ── Reports ───────────────────────────────────────────────
  { code: "reports.run",          category: "Reports", description: "Run on-demand reports." },
  { code: "reports.schedule",     category: "Reports", description: "Schedule recurring reports." },
  { code: "reports.export.pdf",   category: "Reports", description: "Export report results as PDF." },
  { code: "reports.export.docx",  category: "Reports", description: "Export report results as DOCX." },

  // ── System ────────────────────────────────────────────────
  { code: "system.read",            category: "System", description: "Read system health, integration status." },
  { code: "system.config.edit",     category: "System", description: "Edit non-pricing system_config (thresholds, formulas)." },
  { code: "system.feature-flags",   category: "System", description: "Toggle feature flags." },

  // ── Users ─────────────────────────────────────────────────
  { code: "users.read",            category: "Users", description: "Look up any user by name / email / phone." },
  { code: "users.create",          category: "Users", description: "Create new user accounts (admin)." },
  { code: "users.disable",         category: "Users", description: "Disable / enable a user account." },
  { code: "users.assign-role",     category: "Users", description: "Assign or remove role + scope on a user." },
  { code: "users.password.reset",  category: "Users", description: "Reset a user's password to a temporary value." },

  // ── Roles ─────────────────────────────────────────────────
  { code: "roles.read",        category: "Roles", description: "View roles and their permissions." },
  { code: "roles.manage",      category: "Roles", description: "Create / clone / edit / archive / delete roles and edit role-permission assignments." },
  { code: "permissions.read",  category: "Roles", description: "View the permission catalogue." },
  { code: "permissions.sync",  category: "Roles", description: "Sync the permission catalogue from code → DB." },

  // ── Data protection ───────────────────────────────────────
  { code: "audit-log.read",                category: "Data protection", description: "Read the signed audit_events ledger." },
  { code: "data.export.subject-request",   category: "Data protection", description: "Export a user's personal data on request (DPO)." },
  { code: "pii.read.raw",                  category: "Data protection", description: "Read raw PII (NID, phone, address) — DPO only." },
  { code: "consent.read",                  category: "Data protection", description: "View consent records." },
  { code: "consent.revoke",                category: "Data protection", description: "Revoke a user's consent." },
];

export const PERMISSION_CODES = PERMISSION_CATALOGUE.map((p) => p.code);
export type PermissionCode = (typeof PERMISSION_CATALOGUE)[number]["code"];

export const PERMISSION_BY_CODE: Record<string, PermissionEntry> = Object.fromEntries(
  PERMISSION_CATALOGUE.map((p) => [p.code, p]),
);

export const PERMISSION_CATEGORIES: PermissionCategory[] = [
  "Sales",
  "Pricing",
  "Cards",
  "Card orders",
  "Card requests",
  "Vehicles",
  "Purposes",
  "Wallet",
  "Pumps",
  "Depots",
  "Tankers",
  "Dispatches",
  "Reconciliation",
  "Anomaly",
  "Audits",
  "Sanctions",
  "Reports",
  "System",
  "Users",
  "Roles",
  "Data protection",
];

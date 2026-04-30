import type { RoleCode, DashboardTier } from "@/lib/types";
import { PERMISSION_CATALOGUE, type PermissionCode } from "./permissions-catalogue";

export type { PermissionCode };

/* ─────────────────────────────────────────────────────────────
 *  Static, code-defined data
 *
 *  - PERMISSION_CATALOGUE  — full list of permissions (in
 *    `permissions-catalogue.ts`). Code-defined because each
 *    permission corresponds to specific code paths.
 *
 *  - ROLE_TIER             — maps a role code to its dashboard
 *    tier. Used for navigation + sidebar selection.
 *
 *  - ROLE_LABEL            — display name for built-in role
 *    codes. Custom roles created via /admin/roles get their
 *    `name` from the DB.
 *
 *  - ROLE_PERMISSIONS_DEFAULT — used ONLY by the seeder. After
 *    seeding, the DB's role_permissions table is the source of
 *    truth and runtime checks read from there (via the JWT).
 *  ───────────────────────────────────────────────────────────── */

export const ROLE_TIER: Record<RoleCode, DashboardTier> = {
  super_admin: "admin",
  platform_engineer: "admin",
  security_auditor: "admin",
  dpo: "admin",
  energy_secretary: "gov",
  bpc_chairman: "gov",
  bpc_ops_director: "gov",
  bpc_region_director: "gov",
  bpc_pricing_officer: "gov",
  bpc_audit_officer: "gov",
  dc: "gov",
  uno: "gov",
  uao: "gov",
  ufo: "gov",
  inspector: "gov",
  brta_officer: "gov",
  nid_officer: "gov",
  depot_manager: "depot",
  depot_dispatcher: "depot",
  depot_loader: "depot",
  depot_auditor: "depot",
  pump_owner: "pump",
  pump_manager: "pump",
  pump_cashier: "pump",
  pump_attendant: "pump",
  vehicle_owner: "customer",
  citizen: "customer",
  household_head: "customer",
};

export const ROLE_LABEL: Record<RoleCode, string> = {
  super_admin: "Super Admin",
  platform_engineer: "Platform Engineer",
  security_auditor: "Security Auditor",
  dpo: "Data Protection Officer",
  energy_secretary: "Energy Secretary",
  bpc_chairman: "BPC Chairman",
  bpc_ops_director: "BPC Operations Director",
  bpc_region_director: "BPC Region Director",
  bpc_pricing_officer: "BPC Pricing Officer",
  bpc_audit_officer: "BPC Audit Officer",
  dc: "District Commissioner",
  uno: "Upazila Nirbahi Officer",
  uao: "Upazila Agriculture Officer",
  ufo: "Upazila Fisheries Officer",
  inspector: "Field Inspector",
  brta_officer: "BRTA Officer",
  nid_officer: "NID Officer",
  depot_manager: "Depot Manager",
  depot_dispatcher: "Depot Dispatcher",
  depot_loader: "Depot Loader",
  depot_auditor: "Depot Auditor",
  pump_owner: "Pump Owner",
  pump_manager: "Pump Manager",
  pump_cashier: "Pump Cashier",
  pump_attendant: "Pump Attendant",
  vehicle_owner: "Vehicle Owner",
  citizen: "Citizen",
  household_head: "Household Head",
};

/** All permission codes — convenience export. */
export const PERMISSION_CODES = PERMISSION_CATALOGUE.map((p) => p.code);

/** Default role → permission mapping. Used by the seeder ONLY.
 *
 *  At runtime, permissions are loaded from the database into the user's JWT
 *  at sign-in. Edits made in /admin/roles are reflected on next sign-in.
 *  Do NOT use this map for runtime authorization. */
export const ROLE_PERMISSIONS_DEFAULT: Partial<Record<RoleCode, PermissionCode[]>> = {
  super_admin: [...PERMISSION_CODES],
  platform_engineer: ["system.read", "system.feature-flags", "users.read", "audit-log.read"],
  security_auditor: ["audit-log.read", "anomaly.read", "users.read", "roles.read", "sales.read.national"],
  dpo: ["pii.read.raw", "consent.read", "consent.revoke", "data.export.subject-request", "audit-log.read"],

  // Gov hierarchy (cumulative):
  //   inspector ⊂ uao/ufo ⊂ bpc_pricing_officer ⊂ bpc_audit_officer ⊂
  //   bpc_region_director ⊂ bpc_ops_director ⊂ bpc_chairman ⊂ energy_secretary
  // Energy Secretary is the ministry head — gets every gov-tier permission.
  bpc_pricing_officer: [
    "pricing.read", "pricing.edit.fee", "pricing.edit.card-price",
    "pricing.edit.subsidy", "pricing.edit.quota-allowance", "pricing.history.read",
    // visibility into the data they price against
    "sales.read.national", "reports.run",
  ],
  bpc_audit_officer: [
    "sales.read.national", "audit-log.read", "anomaly.read", "anomaly.review",
    "audits.read.all", "reports.run",
  ],
  bpc_region_director: [
    "sales.read.regional", "sales.read.district", "sales.read.upazila",
    "pumps.read.all", "depots.read", "tankers.read",
    "anomaly.read", "anomaly.review", "reports.run", "pricing.read",
  ],
  bpc_ops_director: [
    "sales.read.national", "sales.read.regional", "sales.read.district", "sales.read.upazila",
    "pumps.read.all", "depots.read", "depots.manage", "tankers.read", "tankers.gps.read",
    "anomaly.read", "anomaly.review", "anomaly.action",
    "reports.run", "pumps.suspend", "pumps.activate",
    "pricing.read", "pricing.history.read",
    "dispatches.read.all", "audits.read.all", "audit-log.read",
  ],
  bpc_chairman: [
    "sales.read.national", "sales.read.regional", "sales.read.district", "sales.read.upazila",
    "pumps.read.all", "depots.read", "depots.manage", "tankers.read", "tankers.gps.read",
    "anomaly.read", "anomaly.review", "anomaly.action",
    "reports.run", "reports.export.pdf", "reports.export.docx",
    "pumps.suspend", "pumps.activate",
    "pricing.read", "pricing.history.read",
    "dispatches.read.all", "audits.read.all", "audit-log.read",
    "sanctions.impose", "sanctions.appeal.review",
  ],
  energy_secretary: [
    // Everything bpc_chairman can do, PLUS pricing edits + system view.
    "sales.read.national", "sales.read.regional", "sales.read.district", "sales.read.upazila",
    "pumps.read.all", "depots.read", "depots.manage", "tankers.read", "tankers.gps.read",
    "anomaly.read", "anomaly.review", "anomaly.action",
    "reports.run", "reports.export.pdf", "reports.export.docx", "reports.schedule",
    "pumps.suspend", "pumps.activate",
    "pricing.read", "pricing.edit.fee", "pricing.edit.card-price",
    "pricing.edit.subsidy", "pricing.edit.quota-allowance", "pricing.history.read",
    "dispatches.read.all", "audits.read.all", "audit-log.read",
    "sanctions.impose", "sanctions.appeal.review",
    "purposes.read.all", "purposes.approve", "purposes.reject",
    "system.read", "users.read",
  ],

  dc: ["sales.read.district", "pumps.read.all", "anomaly.read", "anomaly.review", "anomaly.action", "sanctions.impose", "reports.run"],
  uno: ["sales.read.upazila", "pumps.read.all", "anomaly.read", "purposes.read.all", "reports.run"],
  uao: ["purposes.approve", "purposes.reject", "purposes.read.all", "anomaly.review", "audits.field.submit"],
  ufo: ["purposes.approve", "purposes.reject", "purposes.read.all", "audits.field.submit"],
  inspector: ["audits.field.submit", "pumps.recon.review", "audits.read.all"],
  brta_officer: ["vehicles.read.all"],
  nid_officer: ["users.read"],

  // Depot hierarchy (cumulative):
  //   loader ⊂ dispatcher / auditor ⊂ depot_manager
  // depot_manager covers everything the dispatcher, loader, and auditor do
  // so they can step in for any role on a small or short-staffed depot.
  depot_loader: [
    "depots.read", "tankers.read",
  ],
  depot_dispatcher: [
    "depots.read", "tankers.read", "tankers.gps.read",
    "dispatches.create", "dispatches.read.all",
  ],
  depot_auditor: [
    "depots.read", "tankers.read",
    "dispatches.read.all", "audits.read.all", "audit-log.read",
    "reports.run",
  ],
  depot_manager: [
    // loader
    "depots.read", "tankers.read",
    // dispatcher
    "tankers.gps.read", "dispatches.create",
    // auditor
    "dispatches.read.all", "audits.read.all", "audit-log.read",
    // manager-specific
    "depots.manage", "tankers.dispatch", "dispatches.close",
    "tankers.create", "tankers.update",
    "reports.run", "reports.export.pdf",
  ],

  // Pump-tier hierarchy: attendant ⊂ cashier+attendant ⊂ manager ⊂ owner.
  // Higher roles inherit everything the lower roles can do, so an owner can
  // step in for any staff position when needed.
  pump_attendant: [
    "sales.record",
    "pumps.recon.submit",
  ],
  pump_cashier: [
    "wallet.topup.cashier",
    "sales.read.pump",
  ],
  pump_manager: [
    // attendant
    "sales.record", "pumps.recon.submit",
    // cashier
    "wallet.topup.cashier", "sales.read.pump",
    // manager-specific
    "pumps.read.own", "pumps.recon.review", "pumps.employees.manage",
  ],
  pump_owner: [
    // attendant
    "sales.record", "pumps.recon.submit",
    // cashier
    "wallet.topup.cashier", "sales.read.pump",
    // manager
    "pumps.read.own", "pumps.recon.review", "pumps.employees.manage",
    // owner-specific
    "reports.run",
  ],

  vehicle_owner: [
    "cards.read.own", "cards.generate.own", "cards.freeze.own", "cards.unfreeze.own", "cards.revoke.own",
    "cards.replace", "cards.orders.create.own", "cards.requests.create.own",
    "wallet.topup.own", "wallet.read.own",
    "vehicles.add.own", "vehicles.read.own", "vehicles.update.own", "vehicles.remove.own", "vehicles.transfer.own",
    "purposes.apply.own", "purposes.remove.own",
    "sales.read.own",
  ],
  citizen: [
    "cards.read.own", "cards.generate.own", "cards.freeze.own", "cards.unfreeze.own", "cards.revoke.own",
    "cards.replace", "cards.orders.create.own", "cards.requests.create.own",
    "wallet.topup.own", "wallet.read.own",
    "vehicles.add.own", "vehicles.read.own", "vehicles.update.own", "vehicles.remove.own", "vehicles.transfer.own",
    "purposes.apply.own", "purposes.remove.own",
    "sales.read.own",
  ],
  household_head: [
    "cards.read.own", "cards.generate.own", "cards.freeze.own", "cards.unfreeze.own", "cards.revoke.own",
    "cards.replace", "cards.orders.create.own", "cards.requests.create.own",
    "wallet.topup.own", "wallet.read.own",
    "vehicles.add.own", "vehicles.read.own", "vehicles.update.own", "vehicles.remove.own", "vehicles.transfer.own",
    "purposes.apply.own", "purposes.remove.own",
    "sales.read.own",
  ],
};

/* Backwards-compat alias for any old import sites that still reference
 * the old name. Marked deprecated so eslint surfaces it. */
/** @deprecated use ROLE_PERMISSIONS_DEFAULT (only for seeding) — runtime checks read from DB-baked JWT. */
export const ROLE_PERMISSIONS = ROLE_PERMISSIONS_DEFAULT;

/* ─────────────────────────────────────────────────────────────
 *  Runtime authorization
 *
 *  Two callable shapes:
 *
 *    (1) `hasPermission(session, perm)` — reads from the
 *        permissions baked into the JWT at sign-in (DB-driven).
 *
 *    (2) `hasPermission(roles[], perm)` — legacy shape. Falls
 *        back to the seed map. Drifts if admin edits role
 *        permissions in /admin/roles. Migrate callers to (1).
 *  ───────────────────────────────────────────────────────────── */

type SessionLike = {
  user?: {
    roles?: string[];
    permissions?: string[];
  };
};

export function hasPermission(
  source: SessionLike | RoleCode[] | undefined | null,
  perm: PermissionCode | string,
): boolean {
  if (!source) return false;

  // (1) Session shape — prefer DB-baked permissions in the JWT.
  if (typeof source === "object" && !Array.isArray(source)) {
    const perms = source.user?.permissions;
    if (perms && perms.length > 0) return perms.includes(perm);
    // Fallback for older JWTs without permissions: derive from role codes.
    const roles = (source.user?.roles ?? []) as RoleCode[];
    return rolesHaveSeedPermission(roles, perm);
  }

  // (2) Legacy: roles[] directly. Uses static seed map.
  return rolesHaveSeedPermission(source as RoleCode[], perm);
}

function rolesHaveSeedPermission(roles: RoleCode[] | undefined, perm: string): boolean {
  if (!roles) return false;
  return roles.some((r) => (ROLE_PERMISSIONS_DEFAULT[r] ?? []).includes(perm as PermissionCode));
}

/** Compute the union of permissions a user effectively has. Prefers the
 *  JWT-baked permissions; falls back to deriving from roles via the seed map. */
export function effectivePermissions(source: SessionLike | RoleCode[] | undefined): string[] {
  if (!source) return [];
  if (typeof source === "object" && !Array.isArray(source)) {
    if (source.user?.permissions && source.user.permissions.length > 0) {
      return source.user.permissions;
    }
    const roles = (source.user?.roles ?? []) as RoleCode[];
    return Array.from(new Set(roles.flatMap((r) => ROLE_PERMISSIONS_DEFAULT[r] ?? [])));
  }
  const roles = source as RoleCode[];
  return Array.from(new Set(roles.flatMap((r) => ROLE_PERMISSIONS_DEFAULT[r] ?? [])));
}

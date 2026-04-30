/* eslint-disable no-console */
import { db } from "../client";
import { roles, permissions, rolePermissions } from "../schema";
import { sql } from "drizzle-orm";
import { ROLE_LABEL, ROLE_PERMISSIONS_DEFAULT, ROLE_TIER } from "../../lib/auth/rbac";
import { PERMISSION_CATALOGUE } from "../../lib/auth/permissions-catalogue";
import { deterministicId } from "./helpers";
import type { RoleCode } from "../../lib/types";

const SCOPE_FOR_TIER: Record<string, "national" | "regional" | "district" | "upazila" | "pump" | "depot" | "entity"> = {
  admin: "national",
  gov: "national",
  depot: "depot",
  pump: "pump",
  customer: "entity",
};

const PARENT_ROLE: Partial<Record<RoleCode, RoleCode>> = {
  bpc_ops_director: "bpc_chairman",
  bpc_region_director: "bpc_ops_director",
  bpc_pricing_officer: "bpc_chairman",
  bpc_audit_officer: "bpc_chairman",
  uno: "dc",
  uao: "uno",
  ufo: "uno",
  inspector: "uno",
  depot_dispatcher: "depot_manager",
  depot_loader: "depot_manager",
  depot_auditor: "depot_manager",
  pump_manager: "pump_owner",
  pump_cashier: "pump_manager",
  pump_attendant: "pump_manager",
};

export async function seedRolesAndPermissions() {
  console.log("[00] Seeding roles, permissions, role_permissions…");

  // 1) Permissions catalogue (from code, with descriptions)
  const permRows = PERMISSION_CATALOGUE.map((entry) => {
    const [resource, ...rest] = entry.code.split(".");
    return {
      id: deterministicId(`perm:${entry.code}`),
      code: entry.code,
      resource,
      action: rest.join(".") || "_",
      description: entry.description,
    };
  });

  await db.insert(permissions).values(permRows).onConflictDoNothing({ target: permissions.code });
  // Refresh descriptions on existing rows so re-seeding picks up wording changes
  for (const p of permRows) {
    await db.execute(sql`
      update permissions set description = ${p.description}, action = ${p.action}, resource = ${p.resource}
      where code = ${p.code}
    `);
  }

  // 2) Roles
  const roleCodes = Object.keys(ROLE_LABEL) as RoleCode[];
  const roleRows = roleCodes.map((code) => ({
    id: deterministicId(`role:${code}`),
    code,
    name: ROLE_LABEL[code],
    scopeType: SCOPE_FOR_TIER[ROLE_TIER[code]],
    description: `${ROLE_LABEL[code]} (seeded)`,
  }));

  await db.insert(roles).values(roleRows).onConflictDoNothing({ target: roles.code });

  // Set parent_role_id in a second pass
  for (const code of roleCodes) {
    const parent = PARENT_ROLE[code];
    if (parent) {
      await db.execute(sql`update roles set parent_role_id = ${deterministicId(`role:${parent}`)} where code = ${code}`);
    }
  }

  // 3) role_permissions — flatten ROLE_PERMISSIONS_DEFAULT (the seed source).
  //    Runtime auth reads from the DB; admin can edit later via /admin/roles.
  const rpRows: { roleId: string; permissionId: string }[] = [];
  for (const code of roleCodes) {
    const perms = ROLE_PERMISSIONS_DEFAULT[code] ?? [];
    for (const p of perms) {
      rpRows.push({
        roleId: deterministicId(`role:${code}`),
        permissionId: deterministicId(`perm:${p}`),
      });
    }
  }
  if (rpRows.length) {
    await db.insert(rolePermissions).values(rpRows).onConflictDoNothing();
  }

  console.log(`  ✓ ${permRows.length} permissions, ${roleRows.length} roles, ${rpRows.length} role_permissions`);
}

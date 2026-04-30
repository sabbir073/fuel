/* eslint-disable no-console */
import { db } from "../client";
import { users, userRoles } from "../schema";
import { ROLE_LABEL, ROLE_TIER } from "../../lib/auth/rbac";
import type { RoleCode } from "../../lib/types";
import { hashPassword, deterministicId, DEMO_PASSWORD } from "./helpers";
import { sql } from "drizzle-orm";

const ROLE_SCOPES: Partial<Record<RoleCode, { district?: string; upazila?: string }>> = {
  dc: { district: "Cumilla" },
  uno: { district: "Cumilla", upazila: "Cumilla Sadar" },
  uao: { district: "Cumilla", upazila: "Cumilla Sadar" },
  ufo: { district: "Khulna", upazila: "Paikgachha" },
  inspector: { district: "Cumilla" },
  bpc_region_director: { district: "Chattogram" },
};

export async function seedUsersPerRole() {
  console.log("[02] Seeding 1 user per role + scope assignments…");

  const roleCodes = Object.keys(ROLE_LABEL) as RoleCode[];
  const passwordHash = hashPassword(DEMO_PASSWORD);

  const userRows = roleCodes.map((code, i) => ({
    id: deterministicId(`user:${code}`),
    name: ROLE_LABEL[code],
    email: `${code.replace(/_/g, ".")}@nsfs.demo`,
    phone: `+88017${String(10000000 + i).slice(0, 8)}`,
    passwordHash,
    status: "active" as const,
    emailVerified: new Date(),
  }));

  await db
    .insert(users)
    .values(userRows)
    .onConflictDoNothing({ target: users.email });

  // Assign each user to their role
  const urRows: typeof userRoles.$inferInsert[] = [];
  for (const code of roleCodes) {
    const userId = deterministicId(`user:${code}`);
    const roleId = deterministicId(`role:${code}`);
    const scope = ROLE_SCOPES[code] ?? {};
    urRows.push({
      id: deterministicId(`user_role:${code}:${code}`),
      userId,
      roleId,
      scopeDistrict: scope.district ?? null,
      scopeUpazila: scope.upazila ?? null,
    });
  }

  // Super admin also gets vehicle_owner + pump_owner for end-to-end dogfooding
  const saUserId = deterministicId(`user:super_admin`);
  for (const extra of ["vehicle_owner", "pump_owner"] as const) {
    urRows.push({
      id: deterministicId(`user_role:super_admin:${extra}`),
      userId: saUserId,
      roleId: deterministicId(`role:${extra}`),
      scopeDistrict: null,
      scopeUpazila: null,
    });
  }

  await db.insert(userRoles).values(urRows).onConflictDoNothing({ target: userRoles.id });

  console.log(`  ✓ ${userRows.length} role-test users, ${urRows.length} user_roles`);
}

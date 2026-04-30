import { db } from "@/db/client";
import { count } from "drizzle-orm";
import { rolePermissions, userRoles } from "@/db/schema";
import { PageHeader } from "@/components/ui/misc";
import { listAllRoles, listAllPermissions } from "@/lib/db/queries/dashboards";
import { PERMISSION_CATALOGUE, PERMISSION_CATEGORIES } from "@/lib/auth/permissions-catalogue";
import { ROLE_LABEL } from "@/lib/auth/rbac";
import { RoleManager } from "./role-manager";

export const dynamic = "force-dynamic";

export default async function RolesPage() {
  const [rolesList, permsList] = await Promise.all([
    listAllRoles(),
    listAllPermissions(),
  ]);

  const allRPs = await db.select().from(rolePermissions);
  const rpMap: Record<string, string[]> = {};
  for (const rp of allRPs) (rpMap[rp.roleId] ??= []).push(rp.permissionId);

  const usageRows = await db
    .select({ roleId: userRoles.roleId, c: count() })
    .from(userRoles)
    .groupBy(userRoles.roleId);
  const usageMap: Record<string, number> = {};
  for (const r of usageRows) usageMap[r.roleId] = Number(r.c);

  const dbCodeSet = new Set(permsList.map((p) => p.code));
  const missingCatalogueCodes = PERMISSION_CATALOGUE
    .filter((p) => !dbCodeSet.has(p.code))
    .map((p) => p.code);

  const builtInCodes = new Set(Object.keys(ROLE_LABEL));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & Permissions"
        subtitle="Roles live in the database — admin-editable. Permissions are code-defined; their assignment to roles is data. Every change is signed and audit-logged, and takes effect for affected users on their next sign-in."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Roles & Permissions" }]}
      />
      <RoleManager
        roles={rolesList.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          scopeType: r.scopeType,
          description: r.description,
          archivedAt: r.archivedAt,
          isBuiltIn: builtInCodes.has(r.code),
          userCount: usageMap[r.id] ?? 0,
        }))}
        permissions={permsList.map((p) => ({
          id: p.id,
          code: p.code,
          resource: p.resource,
          action: p.action,
          description: PERMISSION_CATALOGUE.find((c) => c.code === p.code)?.description ?? "",
          category: PERMISSION_CATALOGUE.find((c) => c.code === p.code)?.category ?? "Sales",
        }))}
        rolePermissionMap={rpMap}
        categories={PERMISSION_CATEGORIES}
        missingCatalogueCount={missingCatalogueCodes.length}
      />
    </div>
  );
}

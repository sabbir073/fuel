import Link from "next/link";
import { UserPlus } from "lucide-react";
import { PageHeader, Avatar } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { listAllUsers } from "@/lib/db/queries/dashboards";
import { db } from "@/db/client";
import { eq } from "drizzle-orm";
import { userRoles, roles } from "@/db/schema";
import { ROLE_LABEL } from "@/lib/auth/rbac";
import type { RoleCode } from "@/lib/types";
import { UserActions } from "./user-actions";

export default async function UsersPage() {
  const list = await listAllUsers(200);

  // Fetch role codes for each user (one query, then group)
  const allUserRoles = await db
    .select({ userId: userRoles.userId, code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId));
  const roleMap = new Map<string, RoleCode[]>();
  for (const r of allUserRoles) {
    const arr = roleMap.get(r.userId) ?? [];
    arr.push(r.code as RoleCode);
    roleMap.set(r.userId, arr);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        subtitle="Create, disable, and assign roles to NSFS users."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Users" }]}
        actions={
          <Link href="/admin/users/new">
            <Button size="sm"><UserPlus className="h-4 w-4" />New user</Button>
          </Link>
        }
      />

      <Card>
        <CardContent>
          <Table>
            <Thead><Tr><Th>User</Th><Th>Roles</Th><Th>Status</Th><Th></Th></Tr></Thead>
            <Tbody>
              {list.map((u) => {
                const userRolesList = roleMap.get(u.id) ?? [];
                return (
                  <Tr key={u.id}>
                    <Td>
                      <Link href={`/admin/users/${u.id}`} className="flex items-center gap-3 hover:opacity-80">
                        <Avatar name={u.name ?? u.email ?? "User"} />
                        <div>
                          <div className="font-medium">{u.name ?? "(no name)"}</div>
                          <div className="text-xs text-slate-500">{u.email ?? u.phone ?? "—"}</div>
                        </div>
                      </Link>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap gap-1">
                        {userRolesList.slice(0, 3).map((rc) => (
                          <Badge key={rc} tone="brand">{ROLE_LABEL[rc] ?? rc}</Badge>
                        ))}
                        {userRolesList.length > 3 && <span className="text-xs text-slate-500">+{userRolesList.length - 3}</span>}
                        {userRolesList.length === 0 && <span className="text-xs text-slate-400">—</span>}
                      </div>
                    </Td>
                    <Td><Badge tone={u.status === "active" ? "green" : "slate"}>{u.status}</Badge></Td>
                    <Td>
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/admin/users/${u.id}`}>
                          <Button size="sm" variant="outline">Manage</Button>
                        </Link>
                        <UserActions userId={u.id} status={u.status} />
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

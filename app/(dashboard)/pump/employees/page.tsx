export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { listMyPumpStaff, listPumpsIOwn } from "@/lib/db/queries/dashboards";
import { EmployeesManager } from "./employees-manager";
import type { RoleCode } from "@/lib/types";

export default async function EmployeesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const activeRole = session.user.activeRole as RoleCode | undefined;
  const canInviteManager = activeRole === "pump_owner";

  const [{ pumps: accessiblePumps, staff }, ownedPumps] = await Promise.all([
    listMyPumpStaff(session.user.id),
    listPumpsIOwn(session.user.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My pump employees"
        subtitle="Invite managers, cashiers, and attendants to your pumps. Each role only sees what their permissions allow — assignments are scoped per pump."
        breadcrumbs={[{ label: "Pump", href: "/pump" }, { label: "Employees" }]}
      />

      {accessiblePumps.length === 0 ? (
        <Card>
          <CardContent className="text-sm text-slate-500">
            You don't have any pumps assigned yet. Contact admin to register your pump or assign you to one.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Staff across {accessiblePumps.length} pump{accessiblePumps.length === 1 ? "" : "s"}</CardTitle>
            <CardDescription>
              {canInviteManager
                ? "As a pump owner, you can invite managers, cashiers, and attendants."
                : "As a pump manager, you can invite cashiers and attendants for the pump you manage."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmployeesManager
              accessiblePumps={accessiblePumps.map((p) => ({
                id: p.id,
                name: p.name,
                bpcCode: p.bpc_code,
                district: p.district,
                upazila: p.upazila,
                myRole: p.my_role,
              }))}
              ownedPumpIds={ownedPumps.map((p) => p.id)}
              staff={staff.map((s) => ({
                userRoleId: s.user_role_id,
                userId: s.user_id,
                name: s.user_name,
                email: s.user_email,
                phone: s.user_phone,
                status: s.user_status,
                role: s.role_code,
                pumpId: s.pump_id,
                pumpName: s.pump_name,
                pumpBpc: s.pump_bpc,
                grantedAt: s.granted_at,
                salesToday: Number(s.sales_today ?? 0),
              }))}
              canInviteManager={canInviteManager}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

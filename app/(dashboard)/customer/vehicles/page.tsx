import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { listVehicles } from "@/lib/db/queries/customers";
import { getRegistrationConfig } from "@/lib/db/queries/dashboards";
import { resolveQuotaForUser } from "@/lib/db/queries/quota";
import { VehiclesManager } from "./vehicles-manager";

export default async function VehiclesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [list, config, quota] = await Promise.all([
    listVehicles(session.user.id),
    getRegistrationConfig(),
    resolveQuotaForUser(session.user.id).catch(() => null),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Vehicles"
        subtitle="Add, edit, and remove vehicles linked to your fuel card. Allowances are set live by gov't policy and apply automatically."
        breadcrumbs={[{ label: "Customer", href: "/customer" }, { label: "Vehicles" }]}
      />

      <Card>
        <CardHeader>
          <CardTitle>Effective monthly quota</CardTitle>
          <CardDescription>
            {quota?.source.kind === "user_override"
              ? "An admin has set a per-user override. Vehicle types still appear here, but your final quota is fixed."
              : "Live total from the resolver — sum of every active vehicle's current type allowance plus any approved purposes."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-semibold text-brand-700 dark:text-brand-300">
            {quota?.totalL ?? 0} <span className="text-base font-normal text-slate-500">L / month</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Vehicles ({list.length})</CardTitle>
          <CardDescription>Each row contributes its current monthly allowance to your effective quota.</CardDescription>
        </CardHeader>
        <CardContent>
          <VehiclesManager
            vehicles={list.map((v) => ({
              id: v.id,
              brtaRegNo: v.brtaRegNo,
              plate: v.plate,
              type: v.type,
              engineCc: v.engineCc,
              status: v.status,
              allowanceL: v.allowanceL,
            }))}
            vehicleAllowances={config.vehicleAllowances}
          />
        </CardContent>
      </Card>
    </div>
  );
}

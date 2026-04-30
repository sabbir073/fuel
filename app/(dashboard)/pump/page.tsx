import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Building2, Fuel, ShieldCheck, AlertTriangle } from "lucide-react";
import { VerticalBar } from "@/components/charts/charts";
import { getOwnerOverview } from "@/lib/db/queries/admin";
import { litres, bdt } from "@/lib/utils";

export default async function PumpOwnerOverview() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // Route each pump-tier role to the page actually built for them.
  // Owners see the aggregate overview here; everyone else gets their workstation.
  const activeRole = session.user.activeRole;
  if (activeRole === "pump_manager") redirect("/pump/manager");
  if (activeRole === "pump_cashier") redirect("/pump/cashier");
  if (activeRole === "pump_attendant") redirect("/pump/attendant");

  const data = await getOwnerOverview(session.user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pump Owner Overview"
        subtitle={data.pumps.length > 0
          ? `Aggregate across ${data.pumps.length} owned pump${data.pumps.length === 1 ? "" : "s"}`
          : "You don't own any pumps yet."}
        breadcrumbs={[{ label: "Pump", href: "/pump" }, { label: "Owner Overview" }]}
      />

      {data.pumps.length === 0 ? (
        <Card><CardContent className="text-sm text-slate-500">
          No pumps assigned to your account. Contact admin to register a pump.
        </CardContent></Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <KpiCard label="Owned pumps" value={data.pumps.length} icon={Building2} tone="brand" />
            <KpiCard label="Sales (MTD)" value={data.totals.cnt} icon={Fuel} />
            <KpiCard label="Litres (MTD)" value={litres(data.totals.litres, { compact: true })} icon={Fuel} tone="brand" />
            <KpiCard label="Revenue (MTD)" value={bdt(data.totals.taka, { compact: true })} icon={ShieldCheck} tone="green" />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader><CardTitle>Per-pump comparison (MTD)</CardTitle></CardHeader>
              <CardContent>
                <VerticalBar
                  data={data.pumps.map((p) => ({ name: p.bpcCode, sales: Math.round(p.mtd.litres) }))}
                  xKey="name"
                  bars={[{ key: "sales", label: "Litres", color: "#0E7A3C" }]}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Compliance</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                {data.pumps.map((p) => (
                  <div key={p.id} className="flex items-center justify-between">
                    <span className="font-medium">{p.bpcCode}</span>
                    <Badge tone={p.complianceScore > 90 ? "green" : p.complianceScore > 75 ? "amber" : "red"}>
                      {p.complianceScore}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>All my pumps</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <Thead><Tr><Th>Pump</Th><Th>District</Th><Th>Sales (MTD)</Th><Th>Litres</Th><Th>Revenue</Th><Th>Status</Th><Th></Th></Tr></Thead>
                <Tbody>
                  {data.pumps.map((p) => (
                    <Tr key={p.id}>
                      <Td className="font-medium">{p.bpcCode}</Td>
                      <Td>{p.district}<span className="text-xs text-slate-500"> · {p.upazila}</span></Td>
                      <Td>{p.mtd.cnt}</Td>
                      <Td>{litres(p.mtd.litres, { compact: true })}</Td>
                      <Td>{bdt(p.mtd.taka, { compact: true })}</Td>
                      <Td>
                        <Badge tone={p.status === "active" ? "green" : "red"}>{p.status}</Badge>
                      </Td>
                      <Td>
                        <Link href={`/pump/${p.id}`}>
                          <Button size="sm" variant="outline">Detail</Button>
                        </Link>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

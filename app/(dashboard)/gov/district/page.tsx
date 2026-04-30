import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { sql, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { pumps } from "@/db/schema";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { VerticalBar } from "@/components/charts/charts";
import { MapPin, Fuel, AlertTriangle, Pause } from "lucide-react";
import { litres } from "@/lib/utils";
import { getOfficerScope } from "@/lib/db/queries/dashboards";

export const dynamic = "force-dynamic";

export default async function DistrictDashboard({
  searchParams,
}: {
  searchParams: Promise<{ district?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const sp = await searchParams;

  // Resolve district scope strictly:
  // 1. Explicit `?district=` query (super_admin & BPC HQ override)
  // 2. Officer's own scope from user_roles.scope_district
  // 3. Otherwise show a "no scope assigned" message — never silently leak
  //    another district's data
  const officerScope = await getOfficerScope(session.user.id);
  const role = session.user.activeRole;
  const isAllDistrictRole = ["super_admin", "bpc_chairman", "bpc_ops_director", "bpc_region_director", "energy_secretary"].includes(role ?? "");
  const district = sp.district ?? officerScope.district ?? (isAllDistrictRole ? null : null);

  if (!district) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="District Dashboard"
          subtitle="No district scope assigned to your account."
          breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "District" }]}
        />
        <Card>
          <CardContent className="text-sm text-slate-500">
            Your role doesn't have a district scope set. Ask admin to assign you a district, or
            {isAllDistrictRole ? " open this page with `?district=Dhaka` to view a specific one." : " visit /gov/national for the country-wide view."}
          </CardContent>
        </Card>
      </div>
    );
  }

  const [pumpsList, byUpazila, anomalyCount, suspendedCount] = await Promise.all([
    db.select().from(pumps).where(eq(pumps.district, district)),
    db.execute<{ upazila: string; pump_count: number; sales_mtd: number; anomalies: number }>(sql`
      select p.upazila,
             count(distinct p.id)::int as pump_count,
             coalesce(sum(case when s.dispensed_at >= date_trunc('month', now()) then s.litres else 0 end), 0)::int as sales_mtd,
             0 as anomalies
      from pumps p
      left join sales s on s.pump_id = p.id
      where p.district = ${district}
      group by 1
    `),
    db.execute<{ c: number }>(sql`
      select count(*)::int as c from anomaly_alerts a
      where a.subject_type='pump' and a.status='open'
        and a.subject_id in (select id from pumps where district=${district})
    `),
    db.execute<{ c: number }>(sql`
      select count(*)::int as c from pumps where district=${district} and status='suspended'
    `),
  ]);

  const upRows = (byUpazila as any).rows ?? byUpazila;
  const totalSalesMtd = upRows.reduce((a: number, b: any) => a + Number(b.sales_mtd), 0);
  const anom = Number((((anomalyCount as any).rows ?? anomalyCount)[0])?.c ?? 0);
  const susp = Number((((suspendedCount as any).rows ?? suspendedCount)[0])?.c ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`District: ${district}`}
        subtitle="District Commissioner view."
        breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "District" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Pumps" value={pumpsList.length} icon={MapPin} tone="brand" />
        <KpiCard label="Sales (MTD)" value={litres(totalSalesMtd, { compact: true })} icon={Fuel} />
        <KpiCard label="Open anomalies" value={anom} icon={AlertTriangle} tone="amber" />
        <KpiCard label="Suspended pumps" value={susp} icon={Pause} tone={susp > 0 ? "red" : "green"} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>By upazila (MTD)</CardTitle></CardHeader>
          <CardContent>
            <VerticalBar
              data={upRows.map((u: any) => ({ name: u.upazila, salesMtd: Number(u.sales_mtd) }))}
              xKey="name"
              bars={[{ key: "salesMtd", label: "Litres", color: "#0E7A3C" }]}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Pumps in {district}</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>Pump</Th><Th>BPC code</Th><Th>Upazila</Th><Th>Compliance</Th><Th>Status</Th></Tr></Thead>
            <Tbody>
              {pumpsList.map((p) => (
                <Tr key={p.id}>
                  <Td className="font-medium">{p.name}</Td>
                  <Td className="font-mono text-xs">{p.bpcCode}</Td>
                  <Td>{p.upazila}</Td>
                  <Td>
                    <Badge tone={p.complianceScore > 90 ? "green" : p.complianceScore > 70 ? "amber" : "red"}>
                      {p.complianceScore}
                    </Badge>
                  </Td>
                  <Td><Badge tone={p.status === "active" ? "green" : "red"}>{p.status}</Badge></Td>
                </Tr>
              ))}
              {pumpsList.length === 0 && (
                <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No pumps.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

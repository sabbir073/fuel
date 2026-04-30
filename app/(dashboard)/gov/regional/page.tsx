import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { HorizontalBar } from "@/components/charts/charts";
import { Map as MapIcon, Fuel, AlertTriangle } from "lucide-react";
import { litres, compact } from "@/lib/utils";
import { getSalesByDistrictMtd } from "@/lib/db/queries/dashboards";

export default async function RegionalDashboard() {
  const [byDistrict, pumpsByDistrict] = await Promise.all([
    getSalesByDistrictMtd(),
    db.execute<{ district: string; pump_count: number; anomaly_open: number }>(sql`
      select p.district,
             count(distinct p.id)::int as pump_count,
             coalesce((select count(*)::int from anomaly_alerts a
                       where a.subject_type='pump' and a.subject_id in (select id from pumps where district=p.district) and a.status='open'), 0)
                as anomaly_open
      from pumps p
      group by p.district
    `),
  ]);

  const pdMap = new Map<string, { pumps: number; anomalies: number }>();
  for (const r of (pumpsByDistrict as any).rows ?? pumpsByDistrict) {
    pdMap.set(r.district, { pumps: Number(r.pump_count), anomalies: Number(r.anomaly_open) });
  }

  const totalLitres = byDistrict.reduce((a, b) => a + Number(b.litres), 0);
  const totalPumps = Array.from(pdMap.values()).reduce((a, b) => a + b.pumps, 0);
  const totalAnomalies = Array.from(pdMap.values()).reduce((a, b) => a + b.anomalies, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Regional Dashboard"
        subtitle="BPC Region Director view — divisions of Bangladesh."
        breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "Regional" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard label="Total pumps" value={compact(totalPumps)} icon={MapIcon} tone="brand" />
        <KpiCard label="Litres (MTD)" value={litres(totalLitres, { compact: true })} icon={Fuel} />
        <KpiCard label="Open anomalies" value={totalAnomalies} icon={AlertTriangle} tone="amber" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>By region (MTD)</CardTitle></CardHeader>
          <CardContent>
            <HorizontalBar data={byDistrict.map((d) => ({ label: d.district, value: Number(d.litres) }))} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>All districts</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>District</Th><Th>Pumps</Th><Th>Sales (MTD)</Th><Th>Anomalies</Th><Th>Status</Th></Tr></Thead>
            <Tbody>
              {byDistrict.map((r) => {
                const pd = pdMap.get(r.district) ?? { pumps: 0, anomalies: 0 };
                return (
                  <Tr key={r.district}>
                    <Td className="font-medium">{r.district}</Td>
                    <Td>{compact(pd.pumps)}</Td>
                    <Td>{litres(Number(r.litres), { compact: true })}</Td>
                    <Td>{pd.anomalies}</Td>
                    <Td><Badge tone={pd.anomalies > 100 ? "amber" : "green"}>{pd.anomalies > 100 ? "Watch" : "OK"}</Badge></Td>
                  </Tr>
                );
              })}
              {byDistrict.length === 0 && (
                <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No data.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { eq, desc, and, gte, sql } from "drizzle-orm";
import { pumps, sales, depotDispatches, reconciliationRecords } from "@/db/schema";
import { listMyAccessiblePumps } from "@/lib/db/queries/dashboards";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Fuel, Receipt, Truck, ShieldCheck } from "lucide-react";
import { SimpleLineChart } from "@/components/charts/charts";
import { bdt, litres, timeAgo } from "@/lib/utils";

export default async function PumpManagerPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // Resolve pump scope strictly to pumps the caller owns or manages — never
  // fall back to "first pump in the system" (that was a security hole).
  const accessible = await listMyAccessiblePumps(session.user.id);
  if (accessible.length === 0) {
    return (
      <div className="p-6 text-sm text-slate-500">
        No pump assigned to your account yet. Ask the pump owner to invite you, or contact admin.
      </div>
    );
  }
  // Pick the first accessible pump. (A pump-picker UI is a follow-up if a single
  // manager ever runs multiple pumps simultaneously.)
  const pump = (await db.select().from(pumps).where(eq(pumps.id, accessible[0].id)).limit(1))[0];
  if (!pump) {
    return <div className="p-6 text-sm text-slate-500">Pump not found.</div>;
  }

  const today = new Date(); today.setHours(0, 0, 0, 0);

  const [todayKpis, recentSales, openDispatches, recon] = await Promise.all([
    db.select({
      cnt: sql<number>`count(*)::int`,
      litres: sql<number>`coalesce(sum(${sales.litres}),0)::float`,
      taka: sql<number>`coalesce(sum(${sales.takaCharged}),0)::float`,
      fee: sql<number>`coalesce(sum(${sales.feeTaka}),0)::float`,
    }).from(sales).where(and(eq(sales.pumpId, pump.id), gte(sales.dispensedAt, today))),
    db.select().from(sales).where(eq(sales.pumpId, pump.id)).orderBy(desc(sales.dispensedAt)).limit(10),
    db.select().from(depotDispatches).where(and(eq(depotDispatches.pumpId, pump.id), sql`status in ('loading','in_transit','discharging')`)).limit(5),
    db.select().from(reconciliationRecords).where(eq(reconciliationRecords.pumpId, pump.id)).orderBy(desc(reconciliationRecords.date)).limit(7),
  ]);

  // 7-day hourly-ish chart — simplified to 7 daily points
  const trend = await db.execute<{ day: string; litres: number }>(sql`
    select date_trunc('day', dispensed_at)::date::text as day,
           coalesce(sum(litres),0)::float as litres
    from sales
    where pump_id = ${pump.id} and dispensed_at >= now() - interval '7 days'
    group by 1 order by 1
  `);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Pump Manager — ${pump.name}`}
        subtitle={`${pump.district} · ${pump.upazila} · ${pump.bpcCode}`}
        breadcrumbs={[{ label: "Pump", href: "/pump" }, { label: "Manager" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Sales (today)" value={Number(todayKpis[0]?.cnt ?? 0)} icon={Fuel} tone="brand" />
        <KpiCard label="Litres" value={litres(Number(todayKpis[0]?.litres ?? 0))} icon={Fuel} />
        <KpiCard label="Revenue" value={bdt(Number(todayKpis[0]?.taka ?? 0))} icon={Receipt} tone="green" />
        <KpiCard label="Fee collected" value={bdt(Number(todayKpis[0]?.fee ?? 0))} icon={ShieldCheck} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Daily sales (last 7 days)</CardTitle></CardHeader>
          <CardContent>
            <SimpleLineChart
              data={(trend as any).rows ?? trend}
              keys={[{ key: "litres", label: "Litres", color: "#0E7A3C" }]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Tanker arrivals expected</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {openDispatches.length === 0 && <div className="text-xs text-slate-500">None expected.</div>}
            {openDispatches.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                <div>
                  <div className="font-medium capitalize">{d.fuelType} · {litres(d.volumeL)}</div>
                  <div className="text-xs text-slate-500 font-mono">{d.arcCode}</div>
                </div>
                <Badge tone={d.status === "in_transit" ? "blue" : d.status === "loading" ? "amber" : "green"}>
                  {d.status.replace("_", " ")}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent sales</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>When</Th><Th>Card</Th><Th>Fuel</Th><Th>Litres</Th><Th>Taka</Th><Th>Method</Th></Tr></Thead>
            <Tbody>
              {recentSales.map((s) => (
                <Tr key={s.id}>
                  <Td className="text-xs">{timeAgo(s.dispensedAt)}</Td>
                  <Td className="font-mono text-xs">{s.cardId8Snapshot}</Td>
                  <Td className="capitalize">{s.fuelType}</Td>
                  <Td>{litres(Number(s.litres))}</Td>
                  <Td>{bdt(Number(s.takaCharged))}</Td>
                  <Td className="text-xs">{s.entryMethod}</Td>
                </Tr>
              ))}
              {recentSales.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No sales today.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Reconciliation history (last 7)</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>Date</Th><Th>Variance</Th><Th>Status</Th></Tr></Thead>
            <Tbody>
              {recon.map((r) => (
                <Tr key={r.id}>
                  <Td>{new Date(r.date).toLocaleDateString()}</Td>
                  <Td>{Number(r.variancePct).toFixed(2)}%</Td>
                  <Td>
                    <Badge tone={r.status === "ok" ? "green" : r.status === "flagged" ? "amber" : "red"}>{r.status}</Badge>
                  </Td>
                </Tr>
              ))}
              {recon.length === 0 && (
                <Tr><Td colSpan={3} className="text-center text-xs text-slate-500">No records.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Truck, AlertTriangle, ClipboardCheck, Calendar, Download } from "lucide-react";
import { litres, timeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DepotReportsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [dailyAggRows, fuelAggRows, varianceRows, exceptionRows, recentReceiptsRows] = await Promise.all([
    db.execute<{ day: string; outbound: number; inbound: number; closed_count: number }>(sql`
      select to_char(date_trunc('day', d.dispatched_at), 'YYYY-MM-DD') as day,
             coalesce(sum(d.volume_l), 0)::int as outbound,
             coalesce(sum(coalesce(r.received_volume_l, 0)), 0)::int as inbound,
             count(distinct case when d.status = 'closed' then d.id end)::int as closed_count
      from depot_dispatches d
      left join pump_receipts r on r.dispatch_id = d.id
      where d.dispatched_at >= now() - interval '14 days'
      group by 1
      order by 1 desc
    `),
    db.execute<{ fuel_type: string; volume: number; count: number }>(sql`
      select d.fuel_type::text,
             coalesce(sum(d.volume_l), 0)::int as volume,
             count(*)::int as count
      from depot_dispatches d
      where d.dispatched_at >= date_trunc('month', now())
      group by 1
      order by volume desc
    `),
    db.execute<{
      id: string; arc_code: string; fuel_type: string;
      volume_l: number; received_l: number; variance_l: number;
      depot_name: string; pump_name: string; pump_bpc: string;
      dispatched_at: Date; received_at: Date | null;
    }>(sql`
      select d.id, d.arc_code, d.fuel_type::text,
             d.volume_l, coalesce(r.received_volume_l, 0) as received_l,
             d.volume_l - coalesce(r.received_volume_l, 0) as variance_l,
             dep.name as depot_name, p.name as pump_name, p.bpc_code as pump_bpc,
             d.dispatched_at, r.received_at
      from depot_dispatches d
      left join pump_receipts r on r.dispatch_id = d.id
      join depots dep on dep.id = d.depot_id
      join pumps  p  on p.id  = d.pump_id
      where d.status = 'closed'
        and d.dispatched_at >= now() - interval '30 days'
        and abs(d.volume_l - coalesce(r.received_volume_l, 0)) > 100
      order by abs(d.volume_l - coalesce(r.received_volume_l, 0)) desc
      limit 25
    `),
    db.execute<{
      id: string; arc_code: string; status: string;
      volume_l: number; depot_name: string; pump_name: string;
      hours_in_transit: number;
    }>(sql`
      select d.id, d.arc_code, d.status::text,
             d.volume_l, dep.name as depot_name, p.name as pump_name,
             extract(epoch from (now() - d.dispatched_at)) / 3600 as hours_in_transit
      from depot_dispatches d
      join depots dep on dep.id = d.depot_id
      join pumps  p  on p.id  = d.pump_id
      where d.status in ('loading', 'in_transit', 'discharging')
        and d.dispatched_at < now() - interval '24 hours'
      order by d.dispatched_at asc
      limit 20
    `),
    db.execute<{
      id: string; arc_code: string; pump_name: string; received_volume_l: number; received_at: Date;
    }>(sql`
      select r.id, d.arc_code, p.name as pump_name, r.received_volume_l, r.received_at
      from pump_receipts r
      join depot_dispatches d on d.id = r.dispatch_id
      join pumps p on p.id = r.pump_id
      order by r.received_at desc
      limit 10
    `),
  ]);

  const daily = ((dailyAggRows as any).rows ?? dailyAggRows) as any[];
  const byFuel = ((fuelAggRows as any).rows ?? fuelAggRows) as any[];
  const variance = ((varianceRows as any).rows ?? varianceRows) as any[];
  const exceptions = ((exceptionRows as any).rows ?? exceptionRows) as any[];
  const recent = ((recentReceiptsRows as any).rows ?? recentReceiptsRows) as any[];

  const todayRow = daily[0];
  const last14Outbound = daily.reduce((a, r) => a + Number(r.outbound), 0);
  const last14Inbound = daily.reduce((a, r) => a + Number(r.inbound), 0);
  const overallVariancePct =
    last14Outbound > 0 ? Math.round(((last14Outbound - last14Inbound) / last14Outbound) * 10000) / 100 : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Depot Reports"
        subtitle="Daily, weekly, monthly outbound and exception reports — all from live dispatch + receipt data."
        breadcrumbs={[{ label: "Depot", href: "/depot" }, { label: "Reports" }]}
        actions={
          <>
            <Button variant="outline" disabled><Calendar className="h-4 w-4" /> Schedule</Button>
            <Button disabled><Download className="h-4 w-4" /> Export PDF</Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard
          label="Outbound today"
          value={todayRow ? litres(Number(todayRow.outbound), { compact: true }) : "0 L"}
          icon={Truck}
          tone="brand"
        />
        <KpiCard label="Outbound (14d)" value={litres(last14Outbound, { compact: true })} icon={Truck} />
        <KpiCard label="Inbound (14d)" value={litres(last14Inbound, { compact: true })} icon={ClipboardCheck} tone="green" />
        <KpiCard
          label="Variance %"
          value={`${overallVariancePct}%`}
          tone={Math.abs(overallVariancePct) <= 0.3 ? "green" : Math.abs(overallVariancePct) <= 1 ? "amber" : "red"}
          icon={AlertTriangle}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Last 14 days</CardTitle>
            <CardDescription>Outbound vs inbound (closed receipts) per day.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <Thead><Tr><Th>Day</Th><Th>Outbound (L)</Th><Th>Inbound (L)</Th><Th>Variance</Th><Th>Closed</Th></Tr></Thead>
              <Tbody>
                {daily.map((d: any) => {
                  const out = Number(d.outbound);
                  const inn = Number(d.inbound);
                  const v = out - inn;
                  return (
                    <Tr key={d.day}>
                      <Td className="text-xs">{d.day}</Td>
                      <Td>{out.toLocaleString()}</Td>
                      <Td>{inn.toLocaleString()}</Td>
                      <Td>
                        <Badge tone={Math.abs(v) <= 100 ? "green" : Math.abs(v) <= 1000 ? "amber" : "red"}>
                          {v >= 0 ? "+" : ""}{v.toLocaleString()}
                        </Badge>
                      </Td>
                      <Td className="text-xs">{d.closed_count}</Td>
                    </Tr>
                  );
                })}
                {daily.length === 0 && (
                  <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No dispatches in the last 14 days.</Td></Tr>
                )}
              </Tbody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>This month by fuel type</CardTitle>
            <CardDescription>Outbound volume + dispatch count.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <Thead><Tr><Th>Fuel</Th><Th>Volume</Th><Th>Dispatches</Th></Tr></Thead>
              <Tbody>
                {byFuel.map((f: any) => (
                  <Tr key={f.fuel_type}>
                    <Td className="capitalize">{f.fuel_type}</Td>
                    <Td>{litres(Number(f.volume), { compact: true })}</Td>
                    <Td>{f.count}</Td>
                  </Tr>
                ))}
                {byFuel.length === 0 && (
                  <Tr><Td colSpan={3} className="text-center text-xs text-slate-500">No dispatches this month.</Td></Tr>
                )}
              </Tbody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Variance exceptions — last 30 days</CardTitle>
          <CardDescription>Closed dispatches where the pump received less than was loaded. Top 25 by absolute variance.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr>
                <Th>ARC</Th><Th>Depot → Pump</Th><Th>Fuel</Th>
                <Th>Loaded</Th><Th>Received</Th><Th>Variance</Th><Th>Dispatched</Th>
              </Tr>
            </Thead>
            <Tbody>
              {variance.map((v: any) => {
                const variance_l = Number(v.variance_l);
                return (
                  <Tr key={v.id}>
                    <Td className="font-mono text-xs">{v.arc_code}</Td>
                    <Td className="text-xs">
                      <div>{v.depot_name}</div>
                      <div className="text-slate-500">→ {v.pump_name} ({v.pump_bpc})</div>
                    </Td>
                    <Td className="capitalize">{v.fuel_type}</Td>
                    <Td>{Number(v.volume_l).toLocaleString()}</Td>
                    <Td>{Number(v.received_l).toLocaleString()}</Td>
                    <Td>
                      <Badge tone={Math.abs(variance_l) <= 200 ? "amber" : "red"}>
                        {variance_l >= 0 ? "+" : ""}{variance_l.toLocaleString()} L
                      </Badge>
                    </Td>
                    <Td className="text-xs">{timeAgo(v.dispatched_at)}</Td>
                  </Tr>
                );
              })}
              {variance.length === 0 && (
                <Tr><Td colSpan={7} className="text-center text-xs text-slate-500">
                  No variance exceptions in the last 30 days.
                </Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stuck dispatches ({exceptions.length})</CardTitle>
          <CardDescription>Open dispatches more than 24 hours old — should be in transit, discharging, or escalated.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr><Th>ARC</Th><Th>Depot → Pump</Th><Th>Status</Th><Th>Volume</Th><Th>Open for</Th><Th></Th></Tr>
            </Thead>
            <Tbody>
              {exceptions.map((e: any) => (
                <Tr key={e.id}>
                  <Td className="font-mono text-xs">{e.arc_code}</Td>
                  <Td className="text-xs">{e.depot_name} → {e.pump_name}</Td>
                  <Td>
                    <Badge tone={e.status === "in_transit" ? "blue" : e.status === "loading" ? "amber" : "brand"}>
                      {e.status.replace("_", " ")}
                    </Badge>
                  </Td>
                  <Td>{Number(e.volume_l).toLocaleString()} L</Td>
                  <Td className="text-xs text-amber-600">{Math.round(Number(e.hours_in_transit))}h</Td>
                  <Td>
                    <Link href="/depot/dispatches">
                      <Button size="sm" variant="outline">Open</Button>
                    </Link>
                  </Td>
                </Tr>
              ))}
              {exceptions.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No stuck dispatches.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent pump receipts</CardTitle>
          <CardDescription>Latest 10 closed dispatches with confirmed delivery.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>ARC</Th><Th>Pump</Th><Th>Received</Th><Th>When</Th></Tr></Thead>
            <Tbody>
              {recent.map((r: any) => (
                <Tr key={r.id}>
                  <Td className="font-mono text-xs">{r.arc_code}</Td>
                  <Td>{r.pump_name}</Td>
                  <Td>{Number(r.received_volume_l).toLocaleString()} L</Td>
                  <Td className="text-xs">{timeAgo(r.received_at)}</Td>
                </Tr>
              ))}
              {recent.length === 0 && (
                <Tr><Td colSpan={4} className="text-center text-xs text-slate-500">No pump receipts yet.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

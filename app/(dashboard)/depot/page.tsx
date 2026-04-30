import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { eq, and, gte, sql } from "drizzle-orm";
import { depots, depotDispatches, tankers, pumpReceipts, pumps } from "@/db/schema";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Database, Truck, Package, AlertCircle } from "lucide-react";
import { SimpleLineChart } from "@/components/charts/charts";
import { listDispatchesWithJoins, getDepotStock } from "@/lib/db/queries/admin";
import { litres, timeAgo } from "@/lib/utils";

export default async function DepotOverview() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // Route each depot-tier role to the page actually built for them.
  // depot_manager sees the aggregate overview here; specialised roles get their
  // own focused page so they don't drown in the manager view.
  const role = session.user.activeRole;
  if (role === "depot_dispatcher") redirect("/depot/dispatches");
  if (role === "depot_loader") redirect("/depot/tankers");
  if (role === "depot_auditor") redirect("/depot/reports");

  const [depotsList, dispatchesList, tankersList, stock] = await Promise.all([
    db.select().from(depots),
    listDispatchesWithJoins(),
    db.select().from(tankers),
    getDepotStock(),
  ]);

  const inTransit = tankersList.filter((t) => t.status === "in_transit");
  const idle = tankersList.filter((t) => t.status === "idle");
  const openDispatches = dispatchesList.filter((d) => ["loading", "in_transit", "discharging"].includes(d.status));

  // 14-day inbound vs outbound
  const trend = await db.execute<{ day: string; outbound: number; inbound: number }>(sql`
    select
      date_trunc('day', d.dispatched_at)::date::text as day,
      coalesce(sum(d.volume_l)::int, 0) as outbound,
      coalesce(sum(coalesce(r.received_volume_l, 0))::int, 0) as inbound
    from depot_dispatches d
    left join pump_receipts r on r.dispatch_id = d.id
    where d.dispatched_at >= now() - interval '14 days'
    group by 1
    order by 1
  `);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Depot Overview"
        subtitle={`${depotsList.length} active depots, real-time movement`}
        breadcrumbs={[{ label: "Depot", href: "/depot" }, { label: "Overview" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Total depots" value={depotsList.length} icon={Database} tone="brand" />
        <KpiCard label="Open dispatches" value={openDispatches.length} icon={Package} tone="amber" />
        <KpiCard label="In-transit tankers" value={inTransit.length} hint={`${idle.length} idle`} icon={Truck} tone="brand" />
        <KpiCard label="Total tankers" value={tankersList.length} icon={Truck} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Inbound vs outbound (last 14 days)</CardTitle></CardHeader>
          <CardContent>
            <SimpleLineChart
              data={(trend as any).rows ?? trend}
              keys={[
                { key: "outbound", label: "Outbound (dispatched)", color: "#0E7A3C" },
                { key: "inbound", label: "Inbound (received)", color: "#F2A60E" },
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Outbound by fuel type (30d)</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {stock.map((s) => (
              <div key={s.fuel_type} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                <span className="capitalize">{s.fuel_type}</span>
                <span className="font-medium">{litres(Number(s.outbound_total), { compact: true })} <span className="text-xs text-slate-500">({s.dispatch_count} trips)</span></span>
              </div>
            ))}
            {stock.length === 0 && <div className="text-xs text-slate-500">No outbound in last 30d.</div>}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Open dispatches</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {openDispatches.slice(0, 8).map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                <div>
                  <div className="font-medium capitalize">{d.fuelType} · {litres(d.volumeL)}</div>
                  <div className="text-xs text-slate-500">
                    <span className="font-mono">{d.arc}</span> → {d.pumpName}
                  </div>
                </div>
                <Badge tone={d.status === "in_transit" ? "blue" : d.status === "loading" ? "amber" : "green"}>
                  {d.status.replace("_", " ")}
                </Badge>
              </div>
            ))}
            {openDispatches.length === 0 && <div className="text-xs text-slate-500">No open dispatches.</div>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Tanker fleet</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {tankersList.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                <div>
                  <div className="font-medium">{t.plate}</div>
                  <div className="text-xs text-slate-500">{litres(t.capacityL)} · GPS {t.gpsDeviceId ?? "—"}</div>
                </div>
                <Badge tone={t.status === "idle" ? "slate" : t.status === "in_transit" ? "blue" : "green"}>
                  {t.status.replace("_", " ")}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

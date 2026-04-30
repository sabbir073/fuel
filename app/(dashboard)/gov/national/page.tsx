import { Fuel, Wallet, AlertTriangle, Truck, BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/components/dashboard/kpi";
import { StackedAreaChart, HorizontalBar, DonutChart, VerticalBar } from "@/components/charts/charts";
import {
  getNationalKpis, getSalesByDay30d, getSalesByDistrictMtd, getSalesByFuelTypeMtd,
  getSalesByVehicleTypeMtd, getTopAnomalousPumps,
} from "@/lib/db/queries/dashboards";
import { bdt, compact, litres } from "@/lib/utils";

const FUEL_COLORS: Record<string, string> = {
  diesel: "#0E7A3C", petrol: "#3FB46A", octane: "#65DA8C", cng: "#F2A60E", kerosene: "#D32F2F",
};

export default async function NationalGovDashboard() {
  const [kpis, byDay, byDistrict, byFuelType, byVehicleType, topAnomalies] = await Promise.all([
    getNationalKpis(),
    getSalesByDay30d(),
    getSalesByDistrictMtd(),
    getSalesByFuelTypeMtd(),
    getSalesByVehicleTypeMtd(),
    getTopAnomalousPumps(10),
  ]);

  // Pivot byDay (rows: {day, fuel_type, litres}) into chart-friendly shape.
  const days = Array.from(new Set(byDay.map((r) => r.day))).sort();
  const dayMap: Record<string, any> = {};
  for (const d of days) dayMap[d] = { date: d };
  for (const r of byDay) {
    dayMap[r.day][r.fuel_type] = Number(r.litres);
  }
  const dayChart = days.map((d) => dayMap[d]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="National Dashboard"
        subtitle="BPC Chairman / Operations Director view — country-wide visibility, in real time."
        breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "National" }]}
        actions={<Button variant="outline">Export PDF</Button>}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Fuel sold (today)" value={litres(Number(kpis.fuel_today_l), { compact: true })} icon={Fuel} tone="brand" />
        <KpiCard label="Fee revenue (today)" value={bdt(Number(kpis.fee_revenue_today))} icon={Wallet} tone="green" />
        <KpiCard label="Open anomalies" value={Number(kpis.anomaly_open)} icon={AlertTriangle} tone="amber" />
        <KpiCard label="Active cards" value={compact(Number(kpis.active_cards))} icon={Truck} tone="green" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>National sales — last 30 days</CardTitle></CardHeader>
          <CardContent>
            <StackedAreaChart
              data={dayChart}
              keys={["diesel", "petrol", "octane", "cng", "kerosene"].map((k) => ({
                key: k, label: k.charAt(0).toUpperCase() + k.slice(1), color: FUEL_COLORS[k],
              }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>By fuel type (MTD)</CardTitle></CardHeader>
          <CardContent>
            <DonutChart
              data={byFuelType.map((f) => ({ name: f.fuel_type, value: Number(f.litres), color: FUEL_COLORS[f.fuel_type] }))}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>By district (MTD)</CardTitle></CardHeader>
          <CardContent>
            <HorizontalBar
              data={byDistrict.map((d) => ({ label: d.district, value: Number(d.litres) }))}
              color="#0E7A3C"
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Top anomalous pumps</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {topAnomalies.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                <div>
                  <div className="font-medium">{p.label}</div>
                  <div className="text-xs text-slate-500">
                    {p.anomaly_count} anomal{p.anomaly_count === 1 ? "y" : "ies"}
                    {p.recon_flagged > 0 && ` · ${p.recon_flagged} recon flagged`}
                  </div>
                </div>
                <Badge tone={Number(p.score) >= 80 ? "red" : "amber"}>{Math.round(Number(p.score))}</Badge>
              </div>
            ))}
            {topAnomalies.length === 0 && <div className="text-xs text-slate-500">No anomalies open.</div>}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>By vehicle type</CardTitle></CardHeader>
          <CardContent>
            <VerticalBar
              data={byVehicleType.map((v) => ({ type: v.vehicle_type.replace("_", " "), litres: Number(v.litres) }))}
              xKey="type"
              bars={[{ key: "litres", label: "Litres (MTD)", color: "#0E7A3C" }]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Treasury position</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Fuel sold (MTD)" value={litres(Number(kpis.fuel_mtd_l), { compact: true })} />
            <Row label="Fee revenue (MTD)" value={bdt(Number(kpis.fee_revenue_mtd))} />
            <Row label="Active users" value={compact(Number(kpis.active_users))} />
            <Row label="Cards issued today" value={compact(Number(kpis.cards_issued_today))} />
            <Row label="Recon-failed pumps" value={String(kpis.recon_failed_pumps)} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
      <span className="text-slate-600 dark:text-slate-400">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

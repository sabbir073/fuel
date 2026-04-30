import Link from "next/link";
import {
  Activity, Users, KeyRound, AlertCircle, Database, ShieldCheck,
  BadgeDollarSign, BarChart3, Truck, Building2, CreditCard, Package, MessageSquareWarning,
} from "lucide-react";
import { KpiCard } from "@/components/dashboard/kpi";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { StackedAreaChart } from "@/components/charts/charts";
import {
  getNationalKpis, getSalesByDay30d, getTopAnomalousPumps, listAuditEvents,
} from "@/lib/db/queries/dashboards";
import { getAdminCounts, getAdminFinancialKpis } from "@/lib/db/queries/admin";
import { compact, bdt, timeAgo, litres } from "@/lib/utils";

const FUEL_COLORS: Record<string, string> = {
  diesel: "#0E7A3C", petrol: "#3FB46A", octane: "#65DA8C", cng: "#F2A60E", kerosene: "#D32F2F",
};

export default async function AdminOverview() {
  const [counts, kpis, fin, byDay, topAnoms, audit] = await Promise.all([
    getAdminCounts(),
    getNationalKpis(),
    getAdminFinancialKpis(),
    getSalesByDay30d(),
    getTopAnomalousPumps(10),
    listAuditEvents(8),
  ]);

  const days = Array.from(new Set(byDay.map((r) => r.day))).sort();
  const dayMap: Record<string, any> = {};
  for (const d of days) dayMap[d] = { date: d };
  for (const r of byDay) dayMap[r.day][r.fuel_type] = Number(r.litres);
  const dayChart = days.map((d) => dayMap[d]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Admin Overview"
        subtitle="Health, money, people, audit — at a glance."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Overview" }]}
      />

      {/* Top-row KPIs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Active users" value={compact(Number(counts.user_active ?? 0))} hint={`${Number(counts.user_count ?? 0)} total`} icon={Users} tone="brand" />
        <KpiCard label="Active cards" value={compact(Number(counts.cards_active ?? 0))} icon={CreditCard} tone="green" />
        <KpiCard label="Active pumps" value={`${counts.pump_active ?? 0}/${counts.pump_count ?? 0}`} icon={Building2} />
        <KpiCard label="Open anomalies" value={Number(counts.anomaly_open ?? 0)} icon={AlertCircle} tone="amber" />
      </div>

      {/* Money row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Fee revenue (today)" value={bdt(fin.feeToday)} icon={BadgeDollarSign} tone="green" />
        <KpiCard label="Fee revenue (MTD)" value={bdt(fin.feeMtd)} icon={BarChart3} tone="brand" />
        <KpiCard label="Card sales (MTD)" value={bdt(fin.cardSalesMtd)} icon={Package} tone="brand" />
        <KpiCard label="Litres sold (MTD)" value={litres(fin.litreMtd, { compact: true })} icon={BadgeDollarSign} />
      </div>

      {/* Chart + integrations */}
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
          <CardHeader><CardTitle>Integration health</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {[
              { name: "NID Wallet (NIDW)", ok: true },
              { name: "BRTA API", ok: true },
              { name: "bKash Merchant", ok: true },
              { name: "Nagad Merchant", ok: true },
              { name: "Rocket Merchant", ok: false },
              { name: "BPC Pricing", ok: true },
              { name: "HSM", ok: true },
              { name: "SMSC", ok: true },
            ].map((s) => (
              <div key={s.name} className="flex items-center justify-between">
                <span>{s.name}</span>
                <Badge tone={s.ok ? "green" : "red"}>{s.ok ? "Healthy" : "Degraded"}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* CRUD shortcuts */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Tile href="/admin/users" icon={Users} label="Users" count={Number(counts.user_count ?? 0)} />
        <Tile href="/admin/cards" icon={CreditCard} label="Cards" count={Number(counts.cards_active ?? 0)} />
        <Tile href="/admin/pumps" icon={Building2} label="Pumps" count={Number(counts.pump_count ?? 0)} />
        <Tile href="/admin/depots" icon={Database} label="Depots" count={Number(counts.depot_count ?? 0)} />
        <Tile href="/admin/tankers" icon={Truck} label="Tankers" count={Number(counts.tanker_count ?? 0)} />
        <Tile href="/admin/roles" icon={KeyRound} label="Roles" count={null} />
      </div>

      {/* Operational signals */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Open issues</CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <Row icon={AlertCircle} tone="amber" label="Open anomalies" value={Number(counts.anomaly_open ?? 0)} href="/gov/anomalies" />
            <Row icon={MessageSquareWarning} tone="amber" label="Open complaints" value={Number(counts.complaint_open ?? 0)} href="/customer/complaints" />
            <Row icon={Package} tone="amber" label="Pending purpose applications" value={Number(counts.purpose_pending ?? 0)} href="/gov/approvals" />
            <Row icon={Truck} tone="blue" label="Open dispatches" value={Number(counts.dispatch_open ?? 0)} href="/admin/tankers" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top anomalous pumps</CardTitle>
          </CardHeader>
          <CardContent>
            {topAnoms.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800">
                No anomalous pumps right now.
              </div>
            ) : (
              <ul className="space-y-3">
                {(() => {
                  const max = Math.max(...topAnoms.map((p) => Number(p.score)), 1);
                  return topAnoms.map((p, i) => {
                    const score = Math.round(Number(p.score));
                    const pct = (score / max) * 100;
                    const tone =
                      score >= 80 ? "bg-red-500"
                      : score >= 40 ? "bg-amber-500"
                      : "bg-slate-400";
                    return (
                      <li key={p.id}>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {i + 1}
                            </span>
                            <Link
                              href={`/admin/pumps/${p.id}`}
                              className="truncate text-sm font-medium hover:text-brand-600"
                              title={p.label}
                            >
                              {p.label}
                            </Link>
                          </div>
                          <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold text-white ${tone}`}>
                            {score}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-1 flex gap-3 text-[11px] text-slate-500">
                          <span>{p.anomaly_count} anomal{p.anomaly_count === 1 ? "y" : "ies"}</span>
                          {p.recon_flagged > 0 && <span>{p.recon_flagged} recon flagged</span>}
                        </div>
                      </li>
                    );
                  });
                })()}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent privileged actions</CardTitle></CardHeader>
          <CardContent className="text-sm">
            <ul className="space-y-2">
              {audit.map((e) => (
                <li key={e.id} className="flex items-start gap-3">
                  <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
                  <div>
                    <div className="font-mono text-xs">{e.action}</div>
                    <div className="text-xs text-slate-500">
                      {e.resource} · {timeAgo(e.createdAt)}
                    </div>
                  </div>
                </li>
              ))}
              {audit.length === 0 && <li className="text-xs text-slate-500">No events yet.</li>}
            </ul>
            <Link href="/admin/audit-log" className="mt-3 inline-block">
              <Button size="sm" variant="outline">View audit log</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Tile({ icon: Icon, label, count, href }: { icon: any; label: string; count: number | null; href: string }) {
  return (
    <Link href={href} className="group flex flex-col items-start gap-2 rounded-lg border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="text-sm font-semibold group-hover:text-brand-600">{label}</div>
        {count !== null && <div className="text-xs text-slate-500">{count} total</div>}
      </div>
    </Link>
  );
}

function Row({ icon: Icon, tone, label, value, href }: { icon: any; tone: "amber" | "blue"; label: string; value: number; href: string }) {
  return (
    <Link href={href} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60">
      <span className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${tone === "amber" ? "text-amber-500" : "text-blue-500"}`} />
        {label}
      </span>
      <Badge tone={tone}>{value}</Badge>
    </Link>
  );
}

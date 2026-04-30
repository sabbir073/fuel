import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StackedAreaChart, DonutChart } from "@/components/charts/charts";
import {
  BarChart3, Wallet, ArrowDownRight, ArrowUpRight, ListOrdered, Calendar,
} from "lucide-react";
import { db } from "@/db/client";
import { sql, eq, desc } from "drizzle-orm";
import { systemConfig, pricingHistory, users } from "@/db/schema";
import { getAdminFinancialKpis } from "@/lib/db/queries/admin";
import {
  walletEventTimeBuckets, walletEventDailyTrend, getSalesByFuelTypeMtd,
} from "@/lib/db/queries/dashboards";
import { bdt, timeAgo } from "@/lib/utils";

export const dynamic = "force-dynamic";

const FUEL_COLORS: Record<string, string> = {
  diesel: "#0E7A3C", petrol: "#3FB46A", octane: "#65DA8C", cng: "#F2A60E", kerosene: "#D32F2F",
};

export default async function GovFinancialPage() {
  const [fin, byFuel, buckets, trend, cfgRow, history] = await Promise.all([
    getAdminFinancialKpis(),
    getSalesByFuelTypeMtd(),
    walletEventTimeBuckets(),
    walletEventDailyTrend(30),
    db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1),
    db
      .select({
        id: pricingHistory.id,
        field: pricingHistory.field,
        beforeValue: pricingHistory.beforeValue,
        afterValue: pricingHistory.afterValue,
        reason: pricingHistory.reason,
        changedAt: pricingHistory.changedAt,
        changedBy: users.name,
      })
      .from(pricingHistory)
      .leftJoin(users, eq(users.id, pricingHistory.changedBy))
      .orderBy(desc(pricingHistory.changedAt))
      .limit(10),
  ]);

  const cfg = cfgRow[0];
  const today = buckets.today ?? { totalIn: 0, totalOut: 0, count: 0 };
  const wtd = buckets.wtd ?? { totalIn: 0, totalOut: 0, count: 0 };
  const mtd = buckets.mtd ?? { totalIn: 0, totalOut: 0, count: 0 };
  const ytd = buckets.ytd ?? { totalIn: 0, totalOut: 0, count: 0 };

  const trendChart = trend.map((t) => ({
    date: t.day,
    in: Number(t.total_in),
    out: Number(t.total_out),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ministry / National Financial"
        subtitle="Energy Secretary · BPC Chairman · Pricing Officer view. All figures live from the wallet ledger and sales tables."
        breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "Financial" }]}
        actions={
          <Link href="/admin/transactions">
            <Button variant="outline" size="sm">
              <ListOrdered className="h-4 w-4" /> Open transactions ledger
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Fee revenue (today)" value={bdt(fin.feeToday)} icon={Wallet} tone="green" />
        <KpiCard label="Fee revenue (MTD)" value={bdt(fin.feeMtd, { compact: true })} icon={ArrowUpRight} tone="brand" />
        <KpiCard label="Card sales (MTD)" value={bdt(fin.cardSalesMtd, { compact: true })} icon={ArrowUpRight} />
        <KpiCard label="Treasury net (YTD)" value={bdt(ytd.totalIn - ytd.totalOut, { compact: true })} icon={BarChart3} tone="green" />
      </div>

      {/* Period treasury cards */}
      <Card>
        <CardHeader>
          <CardTitle>Treasury by period</CardTitle>
          <CardDescription>Money in (top-ups, refunds) vs money out (fees, subsidy debits) across each window.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <PeriodTile label="Today" inAmt={today.totalIn} outAmt={today.totalOut} count={today.count} />
            <PeriodTile label="This week" inAmt={wtd.totalIn} outAmt={wtd.totalOut} count={wtd.count} />
            <PeriodTile label="This month" inAmt={mtd.totalIn} outAmt={mtd.totalOut} count={mtd.count} />
            <PeriodTile label="This year" inAmt={ytd.totalIn} outAmt={ytd.totalOut} count={ytd.count} highlight />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Money in vs out — last 30 days</CardTitle>
            <CardDescription>Aggregate of every wallet movement, by day.</CardDescription>
          </CardHeader>
          <CardContent>
            {trendChart.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-800">
                No transactions in the last 30 days.
              </div>
            ) : (
              <StackedAreaChart
                data={trendChart}
                keys={[
                  { key: "in", label: "Money in", color: "#10b981" },
                  { key: "out", label: "Money out", color: "#ef4444" },
                ]}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Sales by fuel type (MTD)</CardTitle></CardHeader>
          <CardContent>
            {byFuel.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-800">
                No sales this month.
              </div>
            ) : (
              <DonutChart
                data={byFuel.map((f) => ({
                  name: f.fuel_type,
                  value: Number(f.litres),
                  color: FUEL_COLORS[f.fuel_type] ?? "#64748b",
                }))}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pricing levers (live)</CardTitle>
          <CardDescription>
            Read-only here. Editable on <Link href="/admin/pricing" className="text-brand-600 hover:underline">/admin/pricing</Link> by users with the BPC Pricing Officer role.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-2 text-sm md:grid-cols-2 lg:grid-cols-3">
          <Lever label="Per-refuel fee" value={bdt(Number(cfg?.perRefuelFeeBdt ?? 0.10))} />
          <Lever label="Printed card price" value={bdt(Number(cfg?.printedCardPrice ?? 50))} />
          <Lever label="NFC card price" value={bdt(Number(cfg?.nfcCardPrice ?? 500))} />
          <Lever label="NFC replacement (1st)" value={bdt(Number(cfg?.nfcReplacementFirst ?? 200))} />
          <Lever label="Express courier" value={bdt(Number(cfg?.expressCourier ?? 200))} />
          <Lever label="Recon flag threshold" value={`${(Number(cfg?.reconFlagPct ?? 0.3)).toFixed(2)}%`} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pricing audit ribbon</CardTitle>
          <CardDescription>Most recent edits to system_config, with the editor and reason.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {history.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800">
              No pricing changes recorded yet.
            </div>
          ) : (
            history.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                <Badge tone="slate"><Calendar className="mr-1 inline h-3 w-3" />{timeAgo(h.changedAt)}</Badge>
                <span className="font-medium">{h.changedBy ?? "—"}</span>
                <span className="font-mono text-xs">{h.field}</span>
                <span className="text-xs text-slate-500">{JSON.stringify(h.beforeValue)} → {JSON.stringify(h.afterValue)}</span>
                {h.reason && <span className="ml-auto text-xs italic text-slate-500">"{h.reason}"</span>}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Lever({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
      <span className="text-slate-600 dark:text-slate-400">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function PeriodTile({
  label, inAmt, outAmt, count, highlight,
}: { label: string; inAmt: number; outAmt: number; count: number; highlight?: boolean }) {
  const net = inAmt - outAmt;
  return (
    <div className={`rounded-md border p-3 ${
      highlight ? "border-brand-300 bg-brand-50 dark:border-brand-900/60 dark:bg-brand-900/20" : "border-slate-200 dark:border-slate-800"
    }`}>
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-semibold ${net >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>
        {bdt(net, { compact: true })}
      </div>
      <div className="mt-1 flex items-center gap-3 text-[11px]">
        <span className="inline-flex items-center gap-0.5 text-emerald-600">
          <ArrowUpRight className="h-3 w-3" />{bdt(inAmt, { compact: true })}
        </span>
        <span className="inline-flex items-center gap-0.5 text-red-600">
          <ArrowDownRight className="h-3 w-3" />{bdt(outAmt, { compact: true })}
        </span>
        <span className="ml-auto text-slate-500">{count} txn</span>
      </div>
    </div>
  );
}

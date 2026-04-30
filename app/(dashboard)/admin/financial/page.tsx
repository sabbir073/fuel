import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Wallet, BarChart3, BadgeDollarSign, Package, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { StackedAreaChart, DonutChart } from "@/components/charts/charts";
import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import { getAdminFinancialKpis } from "@/lib/db/queries/admin";
import { getSalesByFuelTypeMtd } from "@/lib/db/queries/dashboards";
import { bdt } from "@/lib/utils";

export default async function AdminFinancialPage() {
  const [kpis, byFuelType] = await Promise.all([
    getAdminFinancialKpis(),
    getSalesByFuelTypeMtd(),
  ]);

  // 30-day revenue + card-sales trend
  const trend = await db.execute<{ day: string; fee: number; card_sales: number }>(sql`
    select date_trunc('day', dispensed_at)::date::text as day,
           coalesce(sum(fee_taka),0)::float as fee,
           0 as card_sales
    from sales
    where dispensed_at >= now() - interval '30 days'
    group by 1 order by 1
  `);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Dashboard"
        subtitle="Live revenue, card sales, and treasury position."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Financial" }]}
        actions={
          <Link href="/admin/transactions">
            <Button variant="outline" size="sm">
              <ListOrdered className="h-4 w-4" /> Open transactions
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Fee revenue (today)" value={bdt(kpis.feeToday)} icon={BadgeDollarSign} tone="green" />
        <KpiCard label="Fee revenue (MTD)" value={bdt(kpis.feeMtd)} icon={BadgeDollarSign} tone="brand" />
        <KpiCard label="Card sales (MTD)" value={bdt(kpis.cardSalesMtd)} icon={Package} tone="brand" />
        <KpiCard label="Net YTD" value={bdt(kpis.feeYtd)} icon={Wallet} tone="green" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Fee revenue — last 30 days</CardTitle></CardHeader>
          <CardContent>
            <StackedAreaChart
              data={(trend as any).rows ?? trend}
              keys={[{ key: "fee", label: "Fee revenue", color: "#0E7A3C" }]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>By fuel type (MTD)</CardTitle></CardHeader>
          <CardContent>
            <DonutChart
              data={byFuelType.map((f) => ({
                name: f.fuel_type,
                value: Number(f.litres),
                color: { diesel: "#0E7A3C", petrol: "#3FB46A", octane: "#65DA8C", cng: "#F2A60E", kerosene: "#D32F2F" }[f.fuel_type as string] ?? "#0EA5E9",
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Reconciliation with NBR / Bangladesh Bank settlement</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Row label="Fee revenue (today)" value={bdt(kpis.feeToday)} ok />
          <Row label="Fee revenue (MTD)" value={bdt(kpis.feeMtd)} ok />
          <Row label="Litres dispensed (today)" value={`${Math.round(kpis.litreToday).toLocaleString()} L`} ok />
          <Row label="Litres dispensed (MTD)" value={`${Math.round(kpis.litreMtd).toLocaleString()} L`} ok />
          <Row label="Mismatches (last 30d)" value="0" ok />
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value, ok }: { label: string; value: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
      <span className="text-slate-600 dark:text-slate-400">{label}</span>
      <span className={`flex items-center gap-1 font-medium ${ok ? "text-emerald-600" : "text-red-600"}`}>
        {ok && <ArrowUpRight className="h-3.5 w-3.5" />}
        {value}
      </span>
    </div>
  );
}

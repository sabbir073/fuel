import Link from "next/link";
import { Fuel, Wallet, Globe2, BarChart3, ArrowLeft, Download } from "lucide-react";
import { KpiCard } from "@/components/dashboard/kpi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StackedAreaChart, HorizontalBar, DonutChart } from "@/components/charts/charts";
import { salesByDay, salesByDistrict, salesByFuelType } from "@/lib/mock/data";
import { bdt, compact } from "@/lib/utils";

export default function TransparencyPortal() {
  return (
    <div className="min-h-screen bg-white dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-6">
          <Link href="/" className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-300">
            <ArrowLeft className="h-4 w-4" /> Back to NSFS
          </Link>
          <div className="flex items-center gap-2 text-sm">
            <button className="nsfs-btn-outline">
              <Download className="h-4 w-4" /> Quarterly report
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-12 md:px-6">
        <div>
          <div className="text-xs uppercase tracking-wider text-brand-600 dark:text-brand-300">Public Transparency Portal</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
            Where your fuel subsidy goes
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">
            All numbers are aggregated and anonymized. Updated daily. Full methodology in the quarterly report.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard label="Fuel sold (today)" value={compact(5_240_000) + " L"} icon={Fuel} tone="brand" />
          <KpiCard label="Subsidy disbursed (MTD)" value={bdt(840_000_000, { compact: true })} icon={Wallet} tone="green" />
          <KpiCard label="Fee revenue (YTD)" value={bdt(180_000_000, { compact: true })} icon={BarChart3} />
          <KpiCard label="Active citizens" value={compact(48_200_000)} icon={Globe2} tone="brand" />
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader><CardTitle>Daily fuel volume — last 30 days</CardTitle></CardHeader>
            <CardContent>
              <StackedAreaChart
                data={salesByDay}
                keys={[
                  { key: "diesel", label: "Diesel", color: "#0E7A3C" },
                  { key: "petrol", label: "Petrol", color: "#3FB46A" },
                  { key: "octane", label: "Octane", color: "#65DA8C" },
                  { key: "cng", label: "CNG", color: "#F2A60E" },
                  { key: "kerosene", label: "Kerosene", color: "#D32F2F" },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>By fuel type (MTD)</CardTitle></CardHeader>
            <CardContent>
              <DonutChart data={salesByFuelType.map((f) => ({ name: f.name, value: f.value, color: f.color }))} />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle>By district (MTD)</CardTitle></CardHeader>
          <CardContent>
            <HorizontalBar
              data={salesByDistrict.map((d) => ({ label: d.district, value: d.litres }))}
              color="#0E7A3C"
            />
          </CardContent>
        </Card>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300">
          <h3 className="font-semibold">Methodology</h3>
          <p className="mt-2">
            Every figure on this portal is derived from the NSFS append-only signed event ledger. Aggregation
            removes individual identifiers. Numbers update with a 24-hour rolling window to allow for offline
            tablet syncs to settle.
          </p>
        </div>
      </main>

      <footer className="border-t border-slate-200 py-6 text-sm dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 text-center text-slate-500 md:px-6 dark:text-slate-400">
          © 2026 Bangladesh Petroleum Corporation · NSFS public transparency portal
        </div>
      </footer>
    </div>
  );
}

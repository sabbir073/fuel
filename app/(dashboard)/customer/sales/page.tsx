import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import {
  Download, Smartphone, ScanLine, Hash, Fuel, Wallet,
  CalendarDays, CalendarRange, Calendar, History,
} from "lucide-react";
import {
  listSalesForUser, countSalesForUser,
  getUsageBuckets, getUsageByFuelType, getUsageByMonth,
} from "@/lib/db/queries/customers";
import { VerticalBar, DonutChart } from "@/components/charts/charts";
import { bdt, litres, timeAgo } from "@/lib/utils";

const METHOD_ICON: Record<string, any> = { nfc: Smartphone, qr: ScanLine, manual: Hash };
const FUEL_COLORS: Record<string, string> = {
  diesel: "#0E7A3C", petrol: "#3FB46A", octane: "#65DA8C", cng: "#F2A60E", kerosene: "#D32F2F",
};

export default async function CustomerUsagePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; per?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const sp = await searchParams;
  const perPage = Math.min(100, Math.max(10, parseInt(sp.per ?? "20", 10) || 20));
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const offset = (page - 1) * perPage;

  const [items, totalCount, buckets, byFuel, byMonth] = await Promise.all([
    listSalesForUser(session.user.id, perPage, offset),
    countSalesForUser(session.user.id),
    getUsageBuckets(session.user.id),
    getUsageByFuelType(session.user.id),
    getUsageByMonth(session.user.id, 12),
  ]);

  const today = buckets.today ?? { litres: 0, taka: 0, fee: 0, count: 0 };
  const wtd = buckets.wtd ?? { litres: 0, taka: 0, fee: 0, count: 0 };
  const mtd = buckets.mtd ?? { litres: 0, taka: 0, fee: 0, count: 0 };
  const ytd = buckets.ytd ?? { litres: 0, taka: 0, fee: 0, count: 0 };
  const lifetime = buckets.lifetime ?? { litres: 0, taka: 0, fee: 0, count: 0 };

  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
  const fromRow = totalCount === 0 ? 0 : offset + 1;
  const toRow = Math.min(offset + items.length, totalCount);

  function buildHref(target: number, targetPer?: number) {
    const params = new URLSearchParams();
    if (targetPer && targetPer !== 20) params.set("per", String(targetPer));
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return qs ? `/customer/sales?${qs}` : "/customer/sales";
  }

  // Build month chart data — fill missing months with zero so the bar chart is dense.
  const monthSet = new Map(byMonth.map((m) => [m.month, m]));
  const monthlyData: { month: string; litres: number; taka: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7); // YYYY-MM
    const row = monthSet.get(key);
    monthlyData.push({
      month: d.toLocaleDateString("en", { month: "short", year: "2-digit" }),
      litres: row ? Number(row.litres) : 0,
      taka: row ? Number(row.taka) : 0,
    });
  }

  const totalLifetimeFuel = lifetime.litres;
  const totalLifetimeTaka = lifetime.taka + lifetime.fee;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fuel Usage"
        subtitle="Every refuel on your card — how much fuel you used and what you paid. Dispute within 7 days."
        breadcrumbs={[{ label: "Customer", href: "/customer" }, { label: "Usage" }]}
        actions={<Button variant="outline" disabled><Download className="h-4 w-4" /> Export</Button>}
      />

      {/* Period stats — period-based usage at a glance */}
      <Card>
        <CardHeader>
          <CardTitle>Usage by period</CardTitle>
          <CardDescription>Litres consumed, money paid, and refuel count for each window. Fees are included in the total paid.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <PeriodTile label="Today" icon={CalendarDays} {...today} />
            <PeriodTile label="This week" icon={CalendarRange} {...wtd} />
            <PeriodTile label="This month" icon={Calendar} {...mtd} />
            <PeriodTile label="This year" icon={Calendar} {...ytd} />
            <PeriodTile label="Lifetime" icon={History} {...lifetime} highlight />
          </div>
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Last 12 months</CardTitle>
            <CardDescription>Monthly litres consumed.</CardDescription>
          </CardHeader>
          <CardContent>
            {monthlyData.every((m) => m.litres === 0) ? (
              <div className="rounded-md border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-800">
                No fuel usage in the last 12 months.
              </div>
            ) : (
              <VerticalBar
                data={monthlyData}
                xKey="month"
                bars={[{ key: "litres", label: "Litres", color: "#0E7A3C" }]}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>By fuel type</CardTitle>
            <CardDescription>Lifetime split.</CardDescription>
          </CardHeader>
          <CardContent>
            {byFuel.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-800">
                No usage recorded.
              </div>
            ) : (
              <>
                <DonutChart
                  data={byFuel.map((f) => ({
                    name: f.fuel_type,
                    value: Number(f.litres),
                    color: FUEL_COLORS[f.fuel_type] ?? "#64748b",
                  }))}
                />
                <ul className="mt-3 space-y-1 text-xs">
                  {byFuel.map((f) => (
                    <li key={f.fuel_type} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: FUEL_COLORS[f.fuel_type] ?? "#64748b" }} />
                        <span className="capitalize">{f.fuel_type}</span>
                      </span>
                      <span className="font-medium">{litres(Number(f.litres))} · {bdt(Number(f.taka))}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detail table */}
      <Card>
        <CardHeader>
          <CardTitle>Refuel history ({totalCount})</CardTitle>
          <CardDescription>
            {totalCount === 0 ? "No refuels yet." :
              `Showing ${fromRow.toLocaleString()}–${toRow.toLocaleString()} of ${totalCount.toLocaleString()}. Sorted newest first.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr>
                <Th>When</Th><Th>Pump</Th><Th>Fuel</Th><Th>Litres</Th><Th>Paid</Th>
                <Th>Fee</Th><Th>Method</Th><Th>Quota</Th>
              </Tr>
            </Thead>
            <Tbody>
              {items.map((s) => {
                const Icon = METHOD_ICON[s.entryMethod] ?? Hash;
                return (
                  <Tr key={s.id}>
                    <Td className="text-xs">
                      {timeAgo(s.dispensedAt)}
                      <div className="text-[11px] text-slate-400">{new Date(s.dispensedAt).toLocaleString()}</div>
                    </Td>
                    <Td>
                      <div className="font-medium">{s.pumpName ?? <span className="text-slate-400">—</span>}</div>
                      {s.pumpBpc && <div className="font-mono text-[11px] text-slate-500">{s.pumpBpc}</div>}
                    </Td>
                    <Td className="capitalize">{s.fuelType}</Td>
                    <Td className="font-medium">{litres(s.litres)}</Td>
                    <Td>{bdt(s.takaCharged)}</Td>
                    <Td className="text-xs">{bdt(s.feeTaka)}</Td>
                    <Td>
                      <span className="inline-flex items-center gap-1 text-xs">
                        <Icon className="h-3.5 w-3.5 text-slate-400" />
                        {s.entryMethod}
                      </span>
                    </Td>
                    <Td>
                      <Badge tone={s.quotaStatus === "exceeded" ? "amber" : "green"}>{s.quotaStatus}</Badge>
                    </Td>
                  </Tr>
                );
              })}
              {items.length === 0 && (
                <Tr><Td colSpan={8} className="text-center text-xs text-slate-500">No refuels yet.</Td></Tr>
              )}
            </Tbody>
          </Table>

          {totalCount > 0 && (
            <Pagination
              page={page} totalPages={totalPages} perPage={perPage}
              fromRow={fromRow} toRow={toRow} totalCount={totalCount}
              buildHref={buildHref}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function PeriodTile({
  label, icon: Icon, litres: l, taka, fee, count, highlight,
}: {
  label: string; icon: any;
  litres: number; taka: number; fee: number; count: number;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-md border p-3 ${
      highlight
        ? "border-brand-300 bg-brand-50 dark:border-brand-900/60 dark:bg-brand-900/20"
        : "border-slate-200 dark:border-slate-800"
    }`}>
      <div className="mb-2 flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <div className="text-xl font-semibold text-emerald-700 dark:text-emerald-300">
        {litres(l)}
      </div>
      <div className="mt-1 flex items-center gap-3 text-[11px]">
        <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
          <Wallet className="h-3 w-3" />{bdt(taka + fee)}
        </span>
        <span className="ml-auto text-slate-500">{count} refuel{count === 1 ? "" : "s"}</span>
      </div>
      {fee > 0 && (
        <div className="mt-1 text-[10px] text-slate-400">
          incl. {bdt(fee)} in fees
        </div>
      )}
    </div>
  );
}

function Pagination({
  page, totalPages, perPage, fromRow, toRow, totalCount, buildHref,
}: {
  page: number; totalPages: number; perPage: number;
  fromRow: number; toRow: number; totalCount: number;
  buildHref: (page: number, per?: number) => string;
}) {
  const pageNums: (number | "…")[] = [];
  const window = 1;
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || (p >= page - window && p <= page + window)) pageNums.push(p);
    else if (pageNums[pageNums.length - 1] !== "…") pageNums.push("…");
  }
  const pageBtn = "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-xs font-medium transition-colors";
  const inactive = "border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800";
  const active = "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200";
  const disabled = "border-slate-200 text-slate-300 cursor-not-allowed dark:border-slate-800 dark:text-slate-600";
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800/60">
      <div className="text-xs text-slate-500">
        Showing <span className="font-medium">{fromRow.toLocaleString()}</span>–
        <span className="font-medium">{toRow.toLocaleString()}</span> of{" "}
        <span className="font-medium">{totalCount.toLocaleString()}</span> · {perPage}/page
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {page > 1 ? <Link href={buildHref(page - 1, perPage)} className={`${pageBtn} ${inactive}`}>‹ Prev</Link> : <span className={`${pageBtn} ${disabled}`}>‹ Prev</span>}
        {pageNums.map((p, i) =>
          p === "…" ? <span key={`gap-${i}`} className="px-2 text-xs text-slate-400">…</span>
          : p === page ? <span key={p} className={`${pageBtn} ${active}`}>{p}</span>
          : <Link key={p} href={buildHref(p, perPage)} className={`${pageBtn} ${inactive}`}>{p}</Link>,
        )}
        {page < totalPages ? <Link href={buildHref(page + 1, perPage)} className={`${pageBtn} ${inactive}`}>Next ›</Link> : <span className={`${pageBtn} ${disabled}`}>Next ›</span>}
      </div>
    </div>
  );
}

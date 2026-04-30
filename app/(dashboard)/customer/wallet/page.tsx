import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { KpiCard } from "@/components/dashboard/kpi";
import {
  Wallet, ArrowDownToLine, Receipt, ArrowUpRight, ArrowDownRight,
  CalendarDays, CalendarRange, Calendar,
} from "lucide-react";
import { getWallet, listWalletEvents, countWalletEvents } from "@/lib/db/queries/customers";
import { walletEventTimeBuckets } from "@/lib/db/queries/dashboards";
import { db } from "@/db/client";
import { eq } from "drizzle-orm";
import { systemConfig } from "@/db/schema";
import { bdt, timeAgo } from "@/lib/utils";
import { TopUpForm } from "./topup-form";

export default async function WalletPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; per?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const wallet = await getWallet(session.user.id);
  if (!wallet) {
    return (
      <div className="space-y-6">
        <PageHeader title="Wallet" />
        <Card><CardContent>No wallet — please contact support.</CardContent></Card>
      </div>
    );
  }

  const sp = await searchParams;
  const perPage = Math.min(100, Math.max(10, parseInt(sp.per ?? "20", 10) || 20));
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const offset = (page - 1) * perPage;

  const [events, totalEvents, buckets, cfgRow, recent30] = await Promise.all([
    listWalletEvents(wallet.id, perPage, offset),
    countWalletEvents(wallet.id),
    walletEventTimeBuckets({ userId: session.user.id }),
    db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1),
    listWalletEvents(wallet.id, 200), // for the "Top-ups (30d)" KPI
  ]);
  const fee = Number(cfgRow[0]?.perRefuelFeeBdt ?? 0.10);
  const totalPages = Math.max(1, Math.ceil(totalEvents / perPage));
  const fromRow = totalEvents === 0 ? 0 : offset + 1;
  const toRow = Math.min(offset + events.length, totalEvents);

  function buildPageHref(targetPage: number, targetPer?: number) {
    const params = new URLSearchParams();
    if (targetPer && targetPer !== 20) params.set("per", String(targetPer));
    if (targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return qs ? `/customer/wallet?${qs}` : "/customer/wallet";
  }

  const today = buckets.today ?? { totalIn: 0, totalOut: 0, count: 0 };
  const yesterday = buckets.yesterday ?? { totalIn: 0, totalOut: 0, count: 0 };
  const wtd = buckets.wtd ?? { totalIn: 0, totalOut: 0, count: 0 };
  const mtd = buckets.mtd ?? { totalIn: 0, totalOut: 0, count: 0 };
  const ytd = buckets.ytd ?? { totalIn: 0, totalOut: 0, count: 0 };
  const lifetime = buckets.lifetime ?? { totalIn: 0, totalOut: 0, count: 0 };

  const dayDelta = (today.totalIn - today.totalOut) - (yesterday.totalIn - yesterday.totalOut);

  const topupsLast30 = recent30
    .filter((e) => e.kind === "topup" && (Date.now() - e.createdAt.getTime()) < 30 * 86400_000)
    .reduce((s, e) => s + Number(e.deltaTaka), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallet"
        subtitle="Top up via bKash, Nagad, or Rocket. The fee is auto-deducted at each refuel."
        breadcrumbs={[{ label: "Customer", href: "/customer" }, { label: "Wallet" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard label="Wallet balance" value={bdt(wallet.balanceTaka)} icon={Wallet} tone="green" />
        <KpiCard label="Per-refuel fee" value={bdt(fee)} hint="Set by gov't" icon={Receipt} />
        <KpiCard label="Top-ups (30d)" value={bdt(topupsLast30)} icon={ArrowDownToLine} tone="brand" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Activity by period</CardTitle>
          <CardDescription>How much you've topped up vs. spent across each period.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <PeriodCard
              label="Today"
              icon={CalendarDays}
              inAmt={today.totalIn}
              outAmt={today.totalOut}
              count={today.count}
              delta={dayDelta}
              deltaLabel="vs yesterday"
            />
            <PeriodCard
              label="This week"
              icon={CalendarRange}
              inAmt={wtd.totalIn}
              outAmt={wtd.totalOut}
              count={wtd.count}
            />
            <PeriodCard
              label="This month"
              icon={Calendar}
              inAmt={mtd.totalIn}
              outAmt={mtd.totalOut}
              count={mtd.count}
            />
            <PeriodCard
              label="This year"
              icon={Calendar}
              inAmt={ytd.totalIn}
              outAmt={ytd.totalOut}
              count={ytd.count}
            />
            <PeriodCard
              label="Lifetime"
              icon={Wallet}
              inAmt={lifetime.totalIn}
              outAmt={lifetime.totalOut}
              count={lifetime.count}
            />
          </div>
        </CardContent>
      </Card>

      <TopUpForm currentBalance={wallet.balanceTaka} />

      <Card>
        <CardHeader>
          <CardTitle>Wallet events (signed ledger)</CardTitle>
          <CardDescription>
            {totalEvents === 0 ? "No events yet." :
              `Showing ${fromRow.toLocaleString()}–${toRow.toLocaleString()} of ${totalEvents.toLocaleString()}.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>When</Th><Th>Type</Th><Th>Detail</Th><Th className="text-right">Amount</Th></Tr></Thead>
            <Tbody>
              {events.map((e) => (
                <Tr key={e.id}>
                  <Td>{timeAgo(e.createdAt)}</Td>
                  <Td>
                    <Badge tone={e.kind === "topup" || e.kind === "topup_seed" ? "blue" : e.kind.includes("subsidy") ? "green" : "slate"}>
                      {e.kind.replace("_", " ")}
                    </Badge>
                  </Td>
                  <Td className="text-xs text-slate-500">{(e as any).refType ?? "—"}</Td>
                  <Td className={`text-right font-medium ${e.deltaTaka >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                    {e.deltaTaka >= 0 ? "+ " : ""}{bdt(Number(e.deltaTaka))}
                  </Td>
                </Tr>
              ))}
              {events.length === 0 && (
                <Tr><Td colSpan={4} className="text-center text-xs text-slate-500">No events yet.</Td></Tr>
              )}
            </Tbody>
          </Table>

          {totalPages > 1 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              perPage={perPage}
              fromRow={fromRow}
              toRow={toRow}
              totalCount={totalEvents}
              buildHref={buildPageHref}
            />
          )}
        </CardContent>
      </Card>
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
    if (p === 1 || p === totalPages || (p >= page - window && p <= page + window)) {
      pageNums.push(p);
    } else if (pageNums[pageNums.length - 1] !== "…") {
      pageNums.push("…");
    }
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
        {page > 1 ? (
          <Link href={buildHref(page - 1, perPage)} className={`${pageBtn} ${inactive}`}>‹ Prev</Link>
        ) : (
          <span className={`${pageBtn} ${disabled}`}>‹ Prev</span>
        )}
        {pageNums.map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-2 text-xs text-slate-400">…</span>
          ) : p === page ? (
            <span key={p} className={`${pageBtn} ${active}`}>{p}</span>
          ) : (
            <Link key={p} href={buildHref(p, perPage)} className={`${pageBtn} ${inactive}`}>{p}</Link>
          ),
        )}
        {page < totalPages ? (
          <Link href={buildHref(page + 1, perPage)} className={`${pageBtn} ${inactive}`}>Next ›</Link>
        ) : (
          <span className={`${pageBtn} ${disabled}`}>Next ›</span>
        )}
      </div>
    </div>
  );
}

function PeriodCard({
  label, icon: Icon, inAmt, outAmt, count, delta, deltaLabel,
}: {
  label: string; icon: any;
  inAmt: number; outAmt: number; count: number;
  delta?: number; deltaLabel?: string;
}) {
  const net = inAmt - outAmt;
  const netTone = net >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300";
  return (
    <div className="rounded-md border border-slate-200 p-3 dark:border-slate-800">
      <div className="mb-2 flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
        <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <div className={`text-xl font-semibold ${netTone}`}>{bdt(net)}</div>
      <div className="mt-1 flex items-center gap-3 text-[11px]">
        <span className="inline-flex items-center gap-0.5 text-emerald-600">
          <ArrowUpRight className="h-3 w-3" />{bdt(inAmt)}
        </span>
        <span className="inline-flex items-center gap-0.5 text-red-600">
          <ArrowDownRight className="h-3 w-3" />{bdt(outAmt)}
        </span>
        <span className="ml-auto text-slate-500">{count} txn</span>
      </div>
      {typeof delta === "number" && deltaLabel && (
        <div className={`mt-2 inline-flex items-center gap-1 text-[11px] font-medium ${
          delta >= 0 ? "text-emerald-600" : "text-red-600"
        }`}>
          {delta >= 0 ? "▲" : "▼"} {bdt(Math.abs(delta))} {deltaLabel}
        </div>
      )}
    </div>
  );
}

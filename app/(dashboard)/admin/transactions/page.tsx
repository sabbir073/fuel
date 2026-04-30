import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { ArrowDownRight, ArrowUpRight, Wallet, CalendarDays, CalendarRange, Calendar } from "lucide-react";
import {
  listAllWalletEvents, summarizeWalletEvents,
  walletEventTimeBuckets, walletEventDailyTrend, countAllWalletEvents,
} from "@/lib/db/queries/dashboards";
import { StackedAreaChart } from "@/components/charts/charts";
import { bdt, timeAgo } from "@/lib/utils";

const KIND_LABEL: Record<string, string> = {
  topup: "Wallet top-up",
  topup_seed: "Seed top-up",
  sale_debit: "Sale (taka charged)",
  fee_debit: "Fee paid",
  refund: "Refund",
  subsidy_credit: "Subsidy credit",
  adjustment: "Manual adjustment",
};

const REF_TYPE_LABEL: Record<string, string> = {
  topup: "Wallet top-up",
  card_order: "Card order fee",
  card_order_cancel: "Card order refund",
  sale: "Refuel fee",
  seed: "Seed",
};

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; q?: string; from?: string; to?: string; page?: string; per?: string }>;
}) {
  const sp = await searchParams;
  const perPage = Math.min(100, Math.max(10, parseInt(sp.per ?? "25", 10) || 25));
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const offset = (page - 1) * perPage;

  const filter = {
    kind: sp.kind || undefined,
    q: sp.q || undefined,
    fromDate: sp.from ? new Date(sp.from) : undefined,
    toDate: sp.to ? new Date(sp.to) : undefined,
    limit: perPage,
    offset,
  };

  const [events, totalCount, summary, buckets, trend] = await Promise.all([
    listAllWalletEvents(filter),
    countAllWalletEvents(filter),
    summarizeWalletEvents({ fromDate: filter.fromDate, toDate: filter.toDate }),
    walletEventTimeBuckets(),
    walletEventDailyTrend(30),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
  const fromRow = totalCount === 0 ? 0 : offset + 1;
  const toRow = Math.min(offset + events.length, totalCount);

  function buildPageHref(targetPage: number, targetPer?: number) {
    const params = new URLSearchParams();
    if (sp.kind) params.set("kind", sp.kind);
    if (sp.q) params.set("q", sp.q);
    if (sp.from) params.set("from", sp.from);
    if (sp.to) params.set("to", sp.to);
    if (targetPer && targetPer !== 25) params.set("per", String(targetPer));
    if (targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return qs ? `/admin/transactions?${qs}` : "/admin/transactions";
  }

  const totalIn = summary.reduce((a, s) => a + Number(s.total_in), 0);
  const totalOut = summary.reduce((a, s) => a + Number(s.total_out), 0);
  const net = totalIn - totalOut;

  const today = buckets.today ?? { totalIn: 0, totalOut: 0, count: 0 };
  const yesterday = buckets.yesterday ?? { totalIn: 0, totalOut: 0, count: 0 };
  const wtd = buckets.wtd ?? { totalIn: 0, totalOut: 0, count: 0 };
  const mtd = buckets.mtd ?? { totalIn: 0, totalOut: 0, count: 0 };
  const ytd = buckets.ytd ?? { totalIn: 0, totalOut: 0, count: 0 };
  const lifetime = buckets.lifetime ?? { totalIn: 0, totalOut: 0, count: 0 };

  const dayDelta = (today.totalIn - today.totalOut) - (yesterday.totalIn - yesterday.totalOut);

  const trendChart = trend.map((t) => ({
    date: t.day,
    in: Number(t.total_in),
    out: Number(t.total_out),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        subtitle="System-wide wallet ledger — every taka in, every taka out, append-only and signed."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Transactions" }]}
      />

      {/* Top-line totals (filtered) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <SummaryTile
          label="Money in"
          value={bdt(totalIn)}
          icon={ArrowUpRight}
          tone="green"
          sub="Top-ups, refunds, subsidy credits"
        />
        <SummaryTile
          label="Money out"
          value={bdt(totalOut)}
          icon={ArrowDownRight}
          tone="red"
          sub="Fees, sale debits"
        />
        <SummaryTile
          label="Net flow"
          value={bdt(net)}
          icon={Wallet}
          tone={net >= 0 ? "green" : "red"}
          sub="Money in − money out"
        />
      </div>

      {/* Time-bucket cards */}
      <Card>
        <CardHeader>
          <CardTitle>Activity by period</CardTitle>
          <CardDescription>
            Snapshot across standard time buckets (system-wide, ignores filters).
          </CardDescription>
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
              deltaLabel="vs yesterday net"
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

      {/* Daily trend chart */}
      <Card>
        <CardHeader>
          <CardTitle>30-day trend</CardTitle>
          <CardDescription>Daily money in vs. money out across the wallet ledger.</CardDescription>
        </CardHeader>
        <CardContent>
          {trendChart.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800">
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

      {/* Per-kind breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>By transaction kind</CardTitle>
          <CardDescription>Click a row to filter the list below.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr>
              <Th>Kind</Th><Th>Count</Th><Th>In (BDT)</Th><Th>Out (BDT)</Th><Th>Net</Th>
            </Tr></Thead>
            <Tbody>
              {summary.map((s) => {
                const net = Number(s.total_in) - Number(s.total_out);
                return (
                  <Tr key={s.kind}>
                    <Td>
                      <Link
                        href={`/admin/transactions?kind=${s.kind}`}
                        className="font-medium hover:text-brand-600"
                      >
                        {KIND_LABEL[s.kind] ?? s.kind}
                      </Link>
                      <div className="text-xs text-slate-500 font-mono">{s.kind}</div>
                    </Td>
                    <Td>{s.count}</Td>
                    <Td className="text-emerald-600">{Number(s.total_in) > 0 ? bdt(Number(s.total_in)) : "—"}</Td>
                    <Td className="text-red-600">{Number(s.total_out) > 0 ? bdt(Number(s.total_out)) : "—"}</Td>
                    <Td className={net >= 0 ? "text-emerald-600" : "text-red-600"}>{bdt(net)}</Td>
                  </Tr>
                );
              })}
              {summary.length === 0 && (
                <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No transactions yet.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      {/* Filter strip */}
      <Card>
        <CardHeader>
          <CardTitle>
            All transactions ({totalCount})
            {filter.kind && (
              <Badge tone="brand" className="ml-2">
                kind: {filter.kind}
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            {totalCount === 0 ? "No transactions match your filter." :
              `Showing ${fromRow.toLocaleString()}–${toRow.toLocaleString()} of ${totalCount.toLocaleString()}. Sorted newest first.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form method="GET" className="mb-4 flex flex-wrap items-end gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Kind</label>
              <select
                name="kind"
                defaultValue={sp.kind ?? ""}
                className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All</option>
                {Object.entries(KIND_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Search user</label>
              <input
                name="q"
                defaultValue={sp.q ?? ""}
                placeholder="name or email…"
                className="h-9 w-56 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">From</label>
              <input
                type="date" name="from" defaultValue={sp.from ?? ""}
                className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">To</label>
              <input
                type="date" name="to" defaultValue={sp.to ?? ""}
                className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">Per page</label>
              <select
                name="per"
                defaultValue={String(perPage)}
                className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="25">25</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
            </div>
            <button
              type="submit"
              className="h-9 rounded-md bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600"
            >
              Apply
            </button>
            {(sp.kind || sp.q || sp.from || sp.to) && (
              <Link
                href="/admin/transactions"
                className="h-9 rounded-md border border-slate-300 px-4 text-sm flex items-center hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Clear
              </Link>
            )}
          </form>

          <Table>
            <Thead><Tr>
              <Th>When</Th><Th>User</Th><Th>Kind</Th><Th>Reference</Th><Th>Amount</Th>
            </Tr></Thead>
            <Tbody>
              {events.map((e) => {
                const isCredit = Number(e.delta_taka) > 0;
                return (
                  <Tr key={e.id}>
                    <Td className="text-xs text-slate-500">{timeAgo(e.created_at)}</Td>
                    <Td>
                      {e.user_id ? (
                        <Link href={`/admin/users/${e.user_id}`} className="hover:text-brand-600">
                          <div className="font-medium">{e.user_name ?? "(no name)"}</div>
                          <div className="text-xs text-slate-500">{e.user_email ?? "—"}</div>
                        </Link>
                      ) : <span className="text-xs text-slate-400">—</span>}
                    </Td>
                    <Td>
                      <Badge tone={
                        e.kind === "topup" || e.kind === "topup_seed" || e.kind === "subsidy_credit" || e.kind === "refund" ? "green"
                        : e.kind === "fee_debit" || e.kind === "sale_debit" ? "amber"
                        : "slate"
                      }>{KIND_LABEL[e.kind] ?? e.kind}</Badge>
                    </Td>
                    <Td className="text-xs text-slate-500">
                      {e.ref_type ? (
                        <>
                          <div>{REF_TYPE_LABEL[e.ref_type] ?? e.ref_type}</div>
                          {e.ref_id && <div className="font-mono">{e.ref_id.slice(0, 8)}…</div>}
                        </>
                      ) : <span className="text-slate-400">—</span>}
                    </Td>
                    <Td className={`font-mono ${isCredit ? "text-emerald-600" : "text-red-600"}`}>
                      {isCredit ? "+" : "−"}{bdt(Math.abs(Number(e.delta_taka)))}
                    </Td>
                  </Tr>
                );
              })}
              {events.length === 0 && (
                <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No transactions match your filter.</Td></Tr>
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
              totalCount={totalCount}
              buildHref={buildPageHref}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SummaryTile({
  label, value, sub, icon: Icon, tone,
}: { label: string; value: string; sub: string; icon: any; tone: "green" | "red" }) {
  const fg = tone === "green" ? "text-emerald-700" : "text-red-700";
  const bg = tone === "green" ? "bg-emerald-50 dark:bg-emerald-950/30" : "bg-red-50 dark:bg-red-950/30";
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
          <div className={`mt-1 text-2xl font-semibold ${fg}`}>{value}</div>
          <div className="mt-1 text-xs text-slate-500">{sub}</div>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-md ${bg} ${fg}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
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
  // Compact page-number window: show 1, …, page-1, page, page+1, …, last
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
        <span className="text-emerald-600">+{bdt(inAmt)}</span>
        <span className="text-red-600">−{bdt(outAmt)}</span>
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

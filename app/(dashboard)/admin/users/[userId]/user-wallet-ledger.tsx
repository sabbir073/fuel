import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Wallet, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { bdt, timeAgo } from "@/lib/utils";

const KIND_LABEL: Record<string, string> = {
  topup: "Wallet top-up",
  topup_seed: "Seed top-up",
  sale_debit: "Sale (taka)",
  fee_debit: "Fee paid",
  refund: "Refund",
  subsidy_credit: "Subsidy credit",
  adjustment: "Manual adjustment",
};

const REF_TYPE_LABEL: Record<string, string> = {
  topup: "Top-up",
  card_order: "Card order fee",
  card_order_cancel: "Card order refund",
  sale: "Refuel fee",
  seed: "Seed",
};

type Event = {
  id: string;
  createdAt: Date;
  deltaTaka: number;
  kind: string;
  refId: string | null;
  refType: string | null;
};

type Summary = { kind: string; count: number; totalIn: number; totalOut: number };

export function UserWalletLedger({
  userId, balanceTaka, walletExists, events, summary,
  page = 1, perPage = events.length, totalEvents,
}: {
  userId: string;
  balanceTaka: number;
  walletExists: boolean;
  events: Event[];
  summary: Summary[];
  page?: number;
  perPage?: number;
  totalEvents?: number;
}) {
  const totalIn = summary.reduce((a, s) => a + s.totalIn, 0);
  const totalOut = summary.reduce((a, s) => a + s.totalOut, 0);
  const total = totalEvents ?? events.length;
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, perPage)));
  const offset = (page - 1) * perPage;
  const fromRow = total === 0 ? 0 : offset + 1;
  const toRow = Math.min(offset + events.length, total);

  function buildHref(targetPage: number, targetPer?: number) {
    const params = new URLSearchParams();
    if (targetPer && targetPer !== 20) params.set("per", String(targetPer));
    if (targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return qs ? `/admin/users/${userId}?${qs}` : `/admin/users/${userId}`;
  }

  if (!walletExists) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
        This user does not have a wallet yet — it is created automatically when they generate their first card.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <SummaryTile
          label="Current balance"
          value={bdt(balanceTaka)}
          icon={Wallet}
          tone="brand"
          sub="Sum of all events on this wallet"
        />
        <SummaryTile
          label="Total in"
          value={bdt(totalIn)}
          icon={ArrowUpRight}
          tone="green"
          sub="Top-ups + refunds + subsidy credits"
        />
        <SummaryTile
          label="Total out"
          value={bdt(totalOut)}
          icon={ArrowDownRight}
          tone="red"
          sub="Refuel + card-order fees, sale debits"
        />
      </div>

      {summary.length > 0 && (
        <div className="rounded-md border border-slate-200 dark:border-slate-800">
          <div className="border-b border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800">
            By kind
          </div>
          <Table>
            <Thead><Tr>
              <Th>Kind</Th><Th>Count</Th><Th>In</Th><Th>Out</Th><Th>Net</Th>
            </Tr></Thead>
            <Tbody>
              {summary.map((s) => {
                const net = s.totalIn - s.totalOut;
                return (
                  <Tr key={s.kind}>
                    <Td className="text-sm">{KIND_LABEL[s.kind] ?? s.kind}</Td>
                    <Td>{s.count}</Td>
                    <Td className={s.totalIn > 0 ? "text-emerald-600" : "text-slate-400"}>
                      {s.totalIn > 0 ? bdt(s.totalIn) : "—"}
                    </Td>
                    <Td className={s.totalOut > 0 ? "text-red-600" : "text-slate-400"}>
                      {s.totalOut > 0 ? bdt(s.totalOut) : "—"}
                    </Td>
                    <Td className={net >= 0 ? "text-emerald-600" : "text-red-600"}>{bdt(net)}</Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </div>
      )}

      <div className="rounded-md border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 dark:border-slate-800">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Wallet events ({total})
            </div>
            {total > 0 && (
              <div className="text-[11px] text-slate-400">
                Showing {fromRow.toLocaleString()}–{toRow.toLocaleString()} of {total.toLocaleString()}
              </div>
            )}
          </div>
          <Link
            href={`/admin/transactions?q=${userId}`}
            className="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline"
          >
            Open in transactions <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
        <Table>
          <Thead><Tr>
            <Th>When</Th><Th>Kind</Th><Th>Reference</Th><Th>Amount</Th>
          </Tr></Thead>
          <Tbody>
            {events.map((e) => {
              const isCredit = e.deltaTaka > 0;
              return (
                <Tr key={e.id}>
                  <Td className="text-xs text-slate-500">{timeAgo(e.createdAt)}</Td>
                  <Td>
                    <Badge tone={
                      e.kind === "topup" || e.kind === "topup_seed" || e.kind === "subsidy_credit" || e.kind === "refund" ? "green"
                      : e.kind === "fee_debit" || e.kind === "sale_debit" ? "amber"
                      : "slate"
                    }>{KIND_LABEL[e.kind] ?? e.kind}</Badge>
                  </Td>
                  <Td className="text-xs text-slate-500">
                    {e.refType ? (
                      <>
                        <div>{REF_TYPE_LABEL[e.refType] ?? e.refType}</div>
                        {e.refId && <div className="font-mono">{e.refId.slice(0, 8)}…</div>}
                      </>
                    ) : <span className="text-slate-400">—</span>}
                  </Td>
                  <Td className={`font-mono ${isCredit ? "text-emerald-600" : "text-red-600"}`}>
                    {isCredit ? "+" : "−"}{bdt(Math.abs(e.deltaTaka))}
                  </Td>
                </Tr>
              );
            })}
            {events.length === 0 && (
              <Tr><Td colSpan={4} className="text-center text-xs text-slate-500">No transactions yet.</Td></Tr>
            )}
          </Tbody>
        </Table>

        {totalPages > 1 && (
          <div className="border-t border-slate-200 px-3 py-2 dark:border-slate-800">
            <Pagination
              page={page}
              totalPages={totalPages}
              perPage={perPage}
              fromRow={fromRow}
              toRow={toRow}
              totalCount={total}
              buildHref={buildHref}
            />
          </div>
        )}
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
    <div className="flex flex-wrap items-center justify-between gap-3">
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

function SummaryTile({
  label, value, sub, icon: Icon, tone,
}: { label: string; value: string; sub: string; icon: any; tone: "green" | "red" | "brand" }) {
  const fg = tone === "green" ? "text-emerald-700" : tone === "red" ? "text-red-700" : "text-brand-700";
  const bg = tone === "green" ? "bg-emerald-50 dark:bg-emerald-950/30"
    : tone === "red" ? "bg-red-50 dark:bg-red-950/30"
    : "bg-brand-50 dark:bg-brand-900/40";
  return (
    <div className="rounded-md border border-slate-200 p-3 dark:border-slate-800">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
          <div className={`mt-1 text-xl font-semibold ${fg}`}>{value}</div>
          <div className="mt-1 text-xs text-slate-500">{sub}</div>
        </div>
        <div className={`flex h-9 w-9 items-center justify-center rounded-md ${bg} ${fg}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}

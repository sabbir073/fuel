import * as React from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreditCard, AlertTriangle, RotateCcw, RefreshCw } from "lucide-react";
import { listAllCardsForUser, listCardRequestsForUser, listCardOrdersForUser } from "@/lib/db/queries/customers";
import { formatCardId, timeAgo } from "@/lib/utils";
import { CardActions } from "./card-actions";
import { GenerateCardButton } from "./generate-card-button";
import { RestoreOrReplaceButtons } from "./restore-replace";

export default async function MyCardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [cards, requests, orders] = await Promise.all([
    listAllCardsForUser(session.user.id),
    listCardRequestsForUser(session.user.id),
    listCardOrdersForUser(session.user.id),
  ]);

  const active = cards.find((c) => c.state === "active") ?? null;
  const frozen = cards.find((c) => c.state === "frozen") ?? null;
  const revoked = cards.filter((c) => c.state.startsWith("revoked"));
  const card = active ?? frozen;

  const pendingRequest = requests.find((r) => r.status === "pending") ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Fuel Card"
        subtitle="One card. Two physical forms (printed or NFC). Same 8-digit ID."
        breadcrumbs={[{ label: "Customer", href: "/customer" }, { label: "My Card" }]}
      />

      {pendingRequest && (
        <Card className="border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30">
          <CardContent className="flex items-start gap-3 text-sm">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            <div className="flex-1">
              <div className="font-medium">
                {pendingRequest.kind === "restore" ? "Restore request pending review" : "Replacement request pending review"}
              </div>
              <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Submitted {timeAgo(pendingRequest.createdAt)} · Reason: {pendingRequest.reason ?? "—"}
              </div>
            </div>
            <Badge tone="amber">awaiting approval</Badge>
          </CardContent>
        </Card>
      )}

      {!card && revoked.length === 0 && !pendingRequest && (
        <Card>
          <CardHeader>
            <CardTitle>Generate your Fuel Pass</CardTitle>
            <CardDescription>
              You'll get an 8-digit Card ID + QR you can show or dictate at any pump. Free, instant.
              You can later order a printed (৳50) or NFC card (৳500) for tap-and-go.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GenerateCardButton />
          </CardContent>
        </Card>
      )}

      {!card && revoked.length > 0 && !pendingRequest && (
        <Card>
          <CardHeader>
            <CardTitle>Your card is revoked</CardTitle>
            <CardDescription>
              You can request to <b>restore</b> the same 8-digit ID (e.g., card was found / wrongly reported), or
              request a <b>replacement</b> — once admin approves, the old card is deleted and a brand-new
              card with a new ID is generated automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {revoked.map((c) => (
              <div key={c.id} className="rounded-md border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-lg">{formatCardId(c.cardId8)}</div>
                    <div className="text-xs text-slate-500">
                      Revoked {c.revokedAt ? timeAgo(c.revokedAt) : "previously"} · {c.revokedReason ?? "no reason"}
                    </div>
                  </div>
                  <RestoreOrReplaceButtons cardId={c.id} canRestore={c.state === "revoked_user"} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {card && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-1">
            <div className="relative aspect-[1.586/1] w-full max-w-md overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-500 to-emerald-500 p-6 text-white shadow-xl">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider opacity-80">NSFS Fuel Card</div>
                  <div className="mt-1 text-sm opacity-90">Bangladesh Petroleum Corporation</div>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white/15 backdrop-blur">
                  <CreditCard className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-10 font-mono text-3xl tracking-[0.2em]">{formatCardId(card.cardId8)}</div>
              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="text-xs uppercase opacity-70">Holder</div>
                  <div className="text-sm font-medium">{session.user.name}</div>
                </div>
                {card.expiresAt && (
                  <div className="text-right">
                    <div className="text-xs uppercase opacity-70">Valid thru</div>
                    <div className="text-sm font-medium">
                      {new Date(card.expiresAt).toLocaleDateString("en", { month: "short", year: "numeric" })}
                    </div>
                  </div>
                )}
                {card.hasNfc && (
                  <div className="absolute bottom-4 right-4 inline-flex h-7 w-9 items-center justify-center rounded bg-white/15 text-[10px] backdrop-blur">
                    NFC
                  </div>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone={card.state === "active" ? "green" : card.state === "frozen" ? "amber" : "red"}>
                {card.state}
              </Badge>
              <Badge tone="brand">{card.hasNfc ? "NFC enabled" : card.hasPrinted ? "Printed" : "Digital only"}</Badge>
              <Badge tone="slate">Issued {new Date(card.issuedAt).toLocaleDateString()}</Badge>
            </div>
          </div>

          <div className="space-y-4 xl:col-span-2">
            <CardActions cardId={card.id} state={card.state} hasNfc={card.hasNfc} hasPrinted={card.hasPrinted} cardId8={card.cardId8} />
          </div>
        </div>
      )}

      {card && revoked.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Older cards</CardTitle>
            <CardDescription>Previously revoked cards on your account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {revoked.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                <div>
                  <div className="font-mono">{formatCardId(c.cardId8)}</div>
                  <div className="text-xs text-slate-500">{c.revokedReason ?? "—"}</div>
                </div>
                <Badge tone="red">{c.state.replace("_", " ")}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {orders.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Card orders</CardTitle>
            <CardDescription>Live status — updates automatically as the BPC fulfilment team moves your order through the pipeline.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            <ul className="space-y-4">
              {orders.map((o) => (
                <li
                  key={o.id}
                  className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold capitalize">{o.kind.replace("_", " ")} card</span>
                        <span className="text-xs text-slate-500">৳{o.feeTaka}</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        Ordered {timeAgo(o.orderedAt)}
                        {o.fulfilledAt && <> · Delivered {timeAgo(o.fulfilledAt)}</>}
                      </div>
                    </div>
                    <Badge
                      tone={
                        o.status === "delivered" ? "green"
                        : o.status === "cancelled" ? "red"
                        : o.status === "shipped" || o.status === "ready_pickup" ? "blue"
                        : "amber"
                      }
                    >
                      {o.status.replace("_", " ")}
                    </Badge>
                  </div>

                  {o.status !== "cancelled" ? (
                    <OrderProgressStepper status={o.status} kind={o.kind} />
                  ) : (
                    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                      Order cancelled. If you had paid, the fee was refunded to your wallet.
                    </div>
                  )}

                  {(o.trackingId || o.courierPartner) && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/40">
                      {o.courierPartner && (
                        <span><span className="text-slate-500">Courier:</span> <span className="font-medium">{o.courierPartner}</span></span>
                      )}
                      {o.trackingId && (
                        <span><span className="text-slate-500">Tracking:</span> <span className="font-mono">{o.trackingId}</span></span>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {requests.length > 0 && (
        <Card>
          <CardHeader><CardTitle>My card requests</CardTitle></CardHeader>
          <CardContent className="text-sm">
            <ul className="space-y-2">
              {requests.map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      {r.kind === "restore" ? <RotateCcw className="h-4 w-4 text-blue-500" /> : <RefreshCw className="h-4 w-4 text-amber-500" />}
                      <span className="font-medium capitalize">{r.kind}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {r.reason} · {timeAgo(r.createdAt)}
                      {r.decisionNote && <> · note: {r.decisionNote}</>}
                    </div>
                  </div>
                  <Badge tone={
                    r.status === "approved" || r.status === "fulfilled" ? "green" :
                    r.status === "rejected" ? "red" : "amber"
                  }>{r.status}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {card && (
        <Card className="border-blue-200 bg-blue-50/60 dark:border-blue-900/60 dark:bg-blue-950/20">
          <CardContent className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-blue-600" />
            <div className="text-sm">
              <div className="font-medium">Three ways to use this card at any pump</div>
              <ul className="mt-1 list-disc pl-5 text-xs text-slate-600 dark:text-slate-400 space-y-0.5">
                <li><b>Tap</b> the NFC card on the pump tablet (~1s)</li>
                <li>Show <b>QR</b> in this app or on the printed card (~3s)</li>
                <li>Dictate the <b>8-digit ID</b> ({formatCardId(card.cardId8)}) verbally — works fully offline</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* ─── Order pipeline stepper ───────────────────────────────── */

const PIPELINE_DIGITAL = [
  { key: "pending_payment", label: "Pending payment" },
  { key: "paid", label: "Payment confirmed" },
  { key: "in_production", label: "In production" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

function OrderProgressStepper({ status, kind }: { status: string; kind: string }) {
  // For pickup-flow orders we substitute the "shipped" step with "ready for pickup"
  const steps = PIPELINE_DIGITAL.map((s) =>
    s.key === "shipped" && status === "ready_pickup"
      ? { key: "ready_pickup", label: "Ready for pickup" }
      : s,
  );

  const currentIdx = steps.findIndex((s) => s.key === status);
  const effectiveIdx = currentIdx === -1 ? 0 : currentIdx;

  return (
    <div className="space-y-2">
      <div className="flex items-center">
        {steps.map((s, i) => {
          const done = i < effectiveIdx;
          const current = i === effectiveIdx;
          const upcoming = i > effectiveIdx;
          return (
            <React.Fragment key={s.key}>
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-semibold transition-colors ${
                    done
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : current
                      ? "border-brand-500 bg-brand-50 text-brand-700 ring-4 ring-brand-100 dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-900/30"
                      : "border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900"
                  }`}
                >
                  {done ? "✓" : i + 1}
                </div>
              </div>
              {i < steps.length - 1 && (
                <div
                  className={`h-0.5 flex-1 ${
                    i < effectiveIdx ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
      <div className="flex items-start justify-between text-[10px] text-slate-500">
        {steps.map((s, i) => (
          <div
            key={s.key}
            className={`text-center ${i === effectiveIdx ? "font-medium text-brand-700 dark:text-brand-300" : ""}`}
            style={{ width: `${100 / steps.length}%` }}
          >
            {s.label}
          </div>
        ))}
      </div>
    </div>
  );
}

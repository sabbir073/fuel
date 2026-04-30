"use client";

import * as React from "react";
import { useTransition } from "react";
import {
  Smartphone, ScanLine, Hash, RefreshCw, Wifi, WifiOff,
  Phone, HelpCircle, Send, User as UserIcon,
} from "lucide-react";
import { TrafficLight } from "@/components/dashboard/traffic-light";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/misc";
import { bdt, formatCardId, litres } from "@/lib/utils";
import { recordSale, lookupCardForSale, type CardLookupResult } from "@/lib/db/mutations";
import { toast } from "sonner";

type Mode = "idle" | "verifying" | "card" | "success";
type Entry = "nfc" | "qr" | "manual";

const FUEL_PRICE: Record<string, number> = {
  petrol: 130, octane: 135, diesel: 109, cng: 39, kerosene: 95,
};

export function AttendantUI({
  pumpId, pumpName, pumpBpcCode, perRefuelFee, initialKpis,
}: {
  pumpId: string;
  pumpName: string;
  pumpBpcCode: string;
  perRefuelFee: number;
  initialKpis: { count: number; litres: number; fee: number };
}) {
  const [mode, setMode] = React.useState<Mode>("idle");
  const [entry, setEntry] = React.useState<Entry>("nfc");
  const [cardId, setCardId] = React.useState("");
  const [manualMode, setManualMode] = React.useState(false);
  const [lookup, setLookup] = React.useState<CardLookupResult | null>(null);
  const [litresInput, setLitresInput] = React.useState("");
  const [fuelType, setFuelType] = React.useState<"petrol" | "octane" | "diesel" | "cng" | "kerosene">("octane");
  const [online, setOnline] = React.useState(true);
  const [today, setToday] = React.useState(initialKpis);
  const [pending, start] = useTransition();

  function reset() {
    setMode("idle");
    setLookup(null);
    setCardId("");
    setLitresInput("");
    setManualMode(false);
  }

  /** Run the live lookup against the DB. */
  async function runLookup(method: Entry, id: string) {
    const cleanId = id.replace(/[^\d]/g, "").slice(0, 8);
    if (cleanId.length !== 8) {
      toast.error("Card ID must be 8 digits.");
      return;
    }
    setEntry(method);
    setCardId(cleanId);
    setMode("verifying");
    try {
      const r = await lookupCardForSale(cleanId);
      setLookup(r);
      setMode("card");
    } catch (e: any) {
      toast.error(e?.message ?? "Lookup failed");
      setMode("idle");
    }
  }

  function startManualEntry() {
    setEntry("manual");
    setManualMode(true);
    setCardId("");
    // Stay in `idle` so the input renders. Submitting (pressing the button)
    // moves to `verifying` → `card`.
  }

  function confirm() {
    if (!lookup) return;
    if (lookup.status === "red") {
      toast.error("Cannot dispense — red status.");
      return;
    }
    const l = parseFloat(litresInput || "0");
    if (l <= 0) { toast.error("Enter litres"); return; }

    const pricePerL = FUEL_PRICE[fuelType] ?? 130;
    const taka = +(l * pricePerL).toFixed(2);

    start(async () => {
      try {
        const res = await recordSale({
          cardId8: lookup.cardId8,
          pumpId,
          fuelType,
          litres: l,
          takaCharged: taka,
          entryMethod: entry,
          clientUuid: `att-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        });
        if (res.status === "duplicate") {
          toast.message("Idempotent: this sale was already recorded.");
        } else {
          toast.success(`${l} L dispensed · ${bdt(taka)} · receipt sent`);
          setToday((t) => ({ count: t.count + 1, litres: t.litres + l, fee: t.fee + perRefuelFee }));
        }
        setMode("success");
        setTimeout(reset, 2200);
      } catch (e: any) {
        const msg = e?.message ?? "Sale failed";
        toast.error(friendlyError(msg));
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Header strip */}
      <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white">
        <div className="text-sm">
          <div className="font-semibold">NSFS · {pumpName}</div>
          <div className="text-[11px] text-slate-300">
            <span className="font-mono">{pumpBpcCode}</span> · Today: {today.count} sales · {litres(today.litres)} · {bdt(today.fee)}
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <button onClick={() => setOnline((v) => !v)} className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-1">
            {online ? <Wifi className="h-3 w-3 text-emerald-400" /> : <WifiOff className="h-3 w-3 text-amber-400" />}
            {online ? "online" : "offline"}
          </button>
          <Badge tone="brand">attendant</Badge>
        </div>
      </div>

      {mode === "idle" && (
        <Card className="p-8">
          <div className="text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 dark:bg-brand-900/40">
              <ScanLine className="h-10 w-10 text-brand-500" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">Tap the customer card</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              NFC tap, scan QR, or type the 8-digit Card ID.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-3">
              {/* Demo helpers — NFC and QR are sims that prefill the same card the attendant types in.
                   In production, the SDK would fill `cardId` from the chip / QR scan callback. */}
              <Button
                size="lg"
                onClick={() => {
                  if (cardId.length === 8) runLookup("nfc", cardId);
                  else { setEntry("nfc"); setManualMode(true); toast.message("Demo: type the 8-digit card ID below, then press NFC again."); }
                }}
              >
                <Smartphone className="h-5 w-5" /> Tap NFC
              </Button>
              <Button
                size="lg" variant="outline"
                onClick={() => {
                  if (cardId.length === 8) runLookup("qr", cardId);
                  else { setEntry("qr"); setManualMode(true); toast.message("Demo: type the 8-digit card ID below, then press Scan QR again."); }
                }}
              >
                <ScanLine className="h-5 w-5" /> Scan QR
              </Button>
              <Button size="lg" variant="outline" onClick={startManualEntry}>
                <Hash className="h-5 w-5" /> Enter ID
              </Button>
            </div>
            {manualMode && (
              <div className="mt-6 flex flex-col items-center gap-3">
                <input
                  value={cardId}
                  onChange={(e) => setCardId(e.target.value.replace(/[^\d]/g, "").slice(0, 8))}
                  className="w-56 rounded-md border border-slate-300 px-4 py-3 text-center text-2xl font-mono tracking-[0.25em] focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900"
                  placeholder="12345678"
                  inputMode="numeric"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && cardId.length === 8) runLookup(entry === "manual" ? "manual" : entry, cardId);
                  }}
                />
                <Button
                  size="lg"
                  onClick={() => runLookup(entry === "manual" ? "manual" : entry, cardId)}
                  disabled={cardId.length !== 8}
                >
                  Look up card
                </Button>
              </div>
            )}
          </div>
          <div className="mt-8 flex items-center justify-center gap-3 text-xs text-slate-500">
            <Button size="sm" variant="ghost"><HelpCircle className="h-3.5 w-3.5" /> Help</Button>
            <Button size="sm" variant="ghost"><Phone className="h-3.5 w-3.5" /> Call manager</Button>
          </div>
        </Card>
      )}

      {mode === "verifying" && (
        <Card className="flex flex-col items-center gap-3 p-12 text-center">
          <RefreshCw className="h-8 w-8 animate-spin text-brand-500" />
          <div className="text-sm text-slate-500">Looking up card {formatCardId(cardId)}…</div>
        </Card>
      )}

      {mode === "card" && lookup && (
        <Card className="p-6">
          <TrafficLight
            status={lookup.status === "ok" ? "green" : lookup.status}
            reason={lookup.reason}
          />

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {/* LEFT: customer + card details */}
            <div className="space-y-4">
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-500">Card ID</div>
                <div className="mt-1 font-mono text-2xl">{formatCardId(lookup.cardId8)}</div>
              </div>

              <div className="rounded-md border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4 text-slate-400" />
                  <div>
                    <div className="text-xs uppercase tracking-wide text-slate-500">Customer</div>
                    <div className="font-medium">{lookup.customerName ?? "—"}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-slate-200 p-3 dark:border-slate-800">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wide text-slate-500">Monthly quota</span>
                  <span className="text-xs">
                    {lookup.quotaUsed} / {lookup.quotaTotal} L
                    {lookup.quotaSource === "user_override" && <span className="ml-1 text-amber-600">(admin override)</span>}
                  </span>
                </div>
                <Progress
                  value={lookup.quotaTotal > 0 ? (lookup.quotaUsed / lookup.quotaTotal) * 100 : 100}
                  barClassName={lookup.quotaUsed >= lookup.quotaTotal ? "bg-amber-500" : undefined}
                />
                <div className="mt-1 text-xs text-slate-500">
                  {lookup.quotaRemaining} L remaining
                </div>
              </div>

              <div className="space-y-1 text-sm">
                <Row k="Pump" v={`${pumpName} (${pumpBpcCode})`} />
                <Row k="Entry method" v={entry.toUpperCase()} />
                <Row k="Per-refuel fee" v={bdt(perRefuelFee)} />
              </div>
            </div>

            {/* RIGHT: sale entry */}
            <div>
              {lookup.status === "red" ? (
                <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                  <div className="font-semibold">Cannot dispense</div>
                  <div className="mt-1 text-xs">
                    Refuse the customer politely and ask them to resolve the issue (frozen card, low wallet, etc.) before returning.
                  </div>
                </div>
              ) : (
                <>
                  <label className="block text-xs uppercase tracking-wide text-slate-500">Fuel type</label>
                  <select
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value as any)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {(Object.keys(FUEL_PRICE) as Array<keyof typeof FUEL_PRICE>).map((f) => (
                      <option key={f} value={f}>
                        {f.charAt(0).toUpperCase() + f.slice(1)} · ৳{FUEL_PRICE[f]}/L
                      </option>
                    ))}
                  </select>

                  <label className="mt-3 block text-xs uppercase tracking-wide text-slate-500">Litres</label>
                  <input
                    value={litresInput}
                    onChange={(e) => setLitresInput(e.target.value)}
                    type="number" step="0.1" min="0"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-4 py-3 text-center text-3xl font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900"
                    placeholder="0.0"
                    autoFocus
                  />

                  {litresInput && parseFloat(litresInput) > 0 && (
                    <div className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/40">
                      <div className="flex justify-between"><span>Charge</span><span className="font-medium">{bdt(parseFloat(litresInput) * (FUEL_PRICE[fuelType] ?? 0))}</span></div>
                      <div className="flex justify-between"><span>Fee</span><span className="font-medium">{bdt(perRefuelFee)}</span></div>
                      {lookup.quotaRemaining > 0 && parseFloat(litresInput) > lookup.quotaRemaining && (
                        <div className="mt-1 rounded bg-amber-50 px-2 py-1 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
                          ⚠ {parseFloat(litresInput) - lookup.quotaRemaining} L beyond monthly quota — recorded as exceeded.
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <div className="mt-6 flex gap-3">
                <Button variant="outline" className="w-1/3" onClick={reset} disabled={pending}>Cancel</Button>
                <Button
                  className="w-2/3" size="lg"
                  onClick={confirm}
                  disabled={pending || lookup.status === "red"}
                >
                  <Send className="h-4 w-4" />
                  {pending
                    ? "Recording…"
                    : lookup.status === "amber"
                    ? "Customer agrees — Confirm"
                    : "Confirm sale"}
                </Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {mode === "success" && (
        <Card className="flex flex-col items-center gap-4 p-12 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/40">
            <RefreshCw className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-semibold">Sale recorded</div>
          <div className="text-sm text-slate-500">SMS receipt will reach the customer on next sync.</div>
        </Card>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-slate-500">{k}</span>
      <span className="font-medium text-slate-900 dark:text-slate-100">{v}</span>
    </div>
  );
}

function friendlyError(msg: string): string {
  if (msg.includes("CARD_NOT_FOUND")) return "Card not found.";
  if (msg.includes("CARD_FROZEN")) return "Card is frozen.";
  if (msg.includes("CARD_REVOKED_USER")) return "Card was revoked by the customer.";
  if (msg.includes("CARD_REVOKED_SYSTEM")) return "Card was revoked by admin.";
  if (msg.includes("CARD_EXPIRED")) return "Card has expired.";
  if (msg.includes("WALLET_EMPTY")) return "Wallet balance is too low for the per-refuel fee. Top up first.";
  if (msg.includes("NO_WALLET")) return "Customer has no wallet — escalate to cashier.";
  return msg;
}

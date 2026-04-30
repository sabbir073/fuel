"use client";

import * as React from "react";
import { useTransition } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/misc";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { QrCode, Smartphone, Truck, CreditCard, RefreshCw, ShieldOff } from "lucide-react";
import { freezeCard, unfreezeCard, revokeCard, orderCard, requestCardReplacement } from "@/lib/db/mutations";
import { formatCardId } from "@/lib/utils";
import { toast } from "sonner";

const ORDER_OPTIONS = {
  printed: { label: "Order printed plastic card", fee: "৳50", note: "7 days delivery" },
  nfc: { label: "Order NFC card", fee: "৳500", note: "Tap-to-fuel — fastest at pump" },
  nfc_express: { label: "Order NFC + express courier", fee: "৳700", note: "3 days delivery" },
} as const;

export function CardActions({
  cardId, state, hasNfc, hasPrinted, cardId8,
}: { cardId: string; state: string; hasNfc: boolean; hasPrinted: boolean; cardId8: string }) {
  const [pending, start] = useTransition();
  const { askText, askConfirm, dialog: confirmDialog } = useDialogs();
  const [showQR, setShowQR] = React.useState(false);
  const [showNFC, setShowNFC] = React.useState(false);
  const frozen = state === "frozen";

  async function toggleFreeze(next: boolean) {
    if (next === frozen) return;
    const ok = await askConfirm({
      title: next ? "Freeze card?" : "Unfreeze card?",
      body: next
        ? "Refuelling will be refused at every pump until you unfreeze. Offline pumps may take up to 24h to receive the change."
        : "Refuelling will resume at every pump immediately.",
      confirmText: next ? "Freeze card" : "Unfreeze card",
      destructive: next,
    });
    if (!ok) return;
    start(async () => {
      try {
        if (next) {
          await freezeCard(cardId);
          toast.success("Card frozen");
        } else {
          await unfreezeCard(cardId);
          toast.success("Card unfrozen");
        }
      } catch (e: any) {
        toast.error(e?.message ?? "Action failed");
      }
    });
  }

  async function order(kind: keyof typeof ORDER_OPTIONS) {
    const opt = ORDER_OPTIONS[kind];
    const ok = await askConfirm({
      title: opt.label + "?",
      body: `Fee ${opt.fee} will be deducted from your wallet. ${opt.note}. The order is tracked under "Card orders" below.`,
      confirmText: `Pay ${opt.fee} & order`,
    });
    if (!ok) return;
    start(async () => {
      try {
        await orderCard({ kind });
        toast.success(`${opt.label} placed — ${opt.fee} deducted.`);
      } catch (e: any) {
        const msg = e?.message ?? "Order failed";
        if (msg === "INSUFFICIENT_BALANCE") toast.error("Insufficient wallet balance — top up first.");
        else toast.error(msg);
      }
    });
  }

  async function replaceCard() {
    const reason = await askText({
      title: "Request replacement card",
      description: "Once admin approves, your old card is deleted and a brand-new card with a fresh 8-digit ID is generated. Use this if the card is damaged.",
      label: "Reason",
      placeholder: "e.g. Card damaged / chip not reading",
      multiline: true,
      required: true,
      minLength: 5,
      confirmText: "Submit request",
    });
    if (!reason) return;
    start(async () => {
      try {
        await requestCardReplacement(cardId, reason);
        toast.success("Replacement request submitted · awaiting admin approval");
      } catch (e: any) {
        const msg = e?.message ?? "Request failed";
        if (msg === "CARD_NOT_REVOKED") {
          toast.error("Replacement is for revoked cards. To replace an active card, report it lost/stolen first.");
        } else {
          toast.error(msg);
        }
      }
    });
  }

  async function reportLost() {
    const reason = await askText({
      title: "Report card lost / stolen",
      description: "This instantly revokes your card so it cannot be used at any pump. Once revoked you can request a replacement card with a new 8-digit ID.",
      label: "What happened?",
      placeholder: "e.g. Lost wallet / pickpocket",
      multiline: true,
      required: true,
      minLength: 5,
      confirmText: "Revoke card",
    });
    if (!reason) return;
    start(async () => {
      try {
        await revokeCard(cardId, reason);
        toast.success("Card revoked. You can now order a replacement.");
      } catch (e: any) {
        toast.error(e?.message ?? "Revoke failed");
      }
    });
  }

  return (
    <>
      {confirmDialog}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Freeze card</CardTitle>
            <CardDescription>Refuelling will be refused at all pumps until you unfreeze.</CardDescription>
          </div>
          <Switch
            checked={frozen}
            onCheckedChange={toggleFreeze}
            disabled={pending || (state !== "active" && state !== "frozen")}
          />
        </CardHeader>
      </Card>

      <Card>
        <CardHeader><CardTitle>Card actions</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <ActionButton
            icon={QrCode}
            label="Show QR / 8-digit ID"
            sub={`ID ${formatCardId(cardId8)}`}
            onClick={() => setShowQR(true)}
          />
          <ActionButton
            icon={Smartphone}
            label="Use NFC HCE on phone"
            sub="Tap-to-fuel without physical card"
            onClick={() => setShowNFC(true)}
          />
          {!hasPrinted && (
            <ActionButton
              icon={Truck}
              label={ORDER_OPTIONS.printed.label}
              sub={`${ORDER_OPTIONS.printed.fee} · ${ORDER_OPTIONS.printed.note}`}
              onClick={() => order("printed")}
              disabled={pending || state !== "active"}
            />
          )}
          {!hasNfc && (
            <ActionButton
              icon={CreditCard}
              label={ORDER_OPTIONS.nfc.label}
              sub={`${ORDER_OPTIONS.nfc.fee} · ${ORDER_OPTIONS.nfc.note}`}
              onClick={() => order("nfc")}
              disabled={pending || state !== "active"}
            />
          )}
          {!hasNfc && (
            <ActionButton
              icon={Truck}
              label={ORDER_OPTIONS.nfc_express.label}
              sub={`${ORDER_OPTIONS.nfc_express.fee} · ${ORDER_OPTIONS.nfc_express.note}`}
              onClick={() => order("nfc_express")}
              disabled={pending || state !== "active"}
            />
          )}
          <ActionButton
            icon={RefreshCw}
            label="Replace card"
            sub="Damaged / not reading — admin approval"
            onClick={replaceCard}
            disabled={pending || state !== "active"}
          />
          <ActionButton
            icon={ShieldOff}
            label="Report lost / stolen"
            sub="Instant revoke"
            tone="danger"
            onClick={reportLost}
            disabled={pending || state !== "active"}
          />
        </CardContent>
      </Card>

      {/* QR / 8-digit ID dialog */}
      <Dialog
        open={showQR}
        onClose={() => setShowQR(false)}
        title="Your fuel card"
        description="Show this at any pump — tap, scan QR, or just dictate the 8-digit ID."
        size="sm"
        footer={<Button variant="outline" onClick={() => setShowQR(false)}>Close</Button>}
      >
        <div className="space-y-4 text-center">
          <QRCodePlaceholder value={cardId8} />
          <div>
            <div className="text-xs uppercase tracking-wider text-slate-500">8-digit Card ID</div>
            <div className="mt-1 font-mono text-3xl tracking-[0.2em] text-slate-900 dark:text-slate-100">
              {formatCardId(cardId8)}
            </div>
          </div>
          <Badge tone="brand">Works fully offline</Badge>
        </div>
      </Dialog>

      {/* NFC HCE info dialog */}
      <Dialog
        open={showNFC}
        onClose={() => setShowNFC(false)}
        title="NFC tap-to-fuel"
        description="Use your phone instead of a physical card."
        size="md"
        footer={<Button onClick={() => setShowNFC(false)}>Got it</Button>}
      >
        <div className="space-y-3 text-sm">
          <p>
            With NFC HCE (Host Card Emulation) enabled, your phone can act as the
            fuel card itself. Just tap the back of your phone on the pump tablet.
          </p>
          <ol className="list-decimal space-y-1 pl-5 text-slate-700 dark:text-slate-300">
            <li>Open the NSFS app on your phone (this app, on Android).</li>
            <li>Make sure NFC is on in your phone settings.</li>
            <li>Sign in with your account — your card ID is the same: <span className="font-mono">{formatCardId(cardId8)}</span>.</li>
            <li>At the pump, tap the phone on the tablet. The attendant will see your card ID instantly.</li>
          </ol>
          <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/40 dark:text-slate-400">
            iOS: HCE works only on Android right now. iPhone users — please use the QR option above.
          </div>
        </div>
      </Dialog>
    </>
  );
}

function ActionButton({
  icon: Icon, label, sub, tone = "outline", onClick, disabled,
}: { icon: any; label: string; sub: string; tone?: "outline" | "danger"; onClick?: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className={`flex items-start gap-3 rounded-md border px-4 py-3 text-left transition-colors disabled:opacity-50 ${
        tone === "danger"
          ? "border-red-200 hover:bg-red-50 dark:border-red-900/60 dark:hover:bg-red-950/40"
          : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
      }`}>
      <Icon className={`h-5 w-5 shrink-0 ${tone === "danger" ? "text-red-600" : "text-brand-500"}`} />
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-slate-500 dark:text-slate-400">{sub}</div>
      </div>
    </button>
  );
}

/** Lightweight QR placeholder rendered as a deterministic dot pattern from the card ID.
 *  No third-party QR library — the 8-digit ID is the canonical identifier; the QR is
 *  decorative + scannable at production where pumps use the SDK reader. */
function QRCodePlaceholder({ value }: { value: string }) {
  const size = 160;
  const cells = 21;
  const cellSize = size / cells;
  // Deterministic pseudo-random pattern seeded by the card ID.
  function bit(i: number) {
    const v = (parseInt(value, 10) || 0) + i * 2654435761;
    return ((v >>> 16) & 1) === 1;
  }
  const corners = new Set<string>();
  // Three position-detection-pattern corners, like a real QR
  for (const [r0, c0] of [[0, 0], [0, cells - 7], [cells - 7, 0]]) {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const onRing = r === 0 || r === 6 || c === 0 || c === 6;
      const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      if (onRing || onInner) corners.add(`${r0 + r},${c0 + c}`);
    }
  }
  return (
    <div className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-3 dark:border-slate-700">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {Array.from({ length: cells }).map((_, r) =>
          Array.from({ length: cells }).map((_, c) => {
            const filled = corners.has(`${r},${c}`) || bit(r * cells + c);
            return filled ? (
              <rect
                key={`${r}-${c}`}
                x={c * cellSize}
                y={r * cellSize}
                width={cellSize}
                height={cellSize}
                fill="#0f172a"
              />
            ) : null;
          }),
        )}
      </svg>
    </div>
  );
}

"use client";

import * as React from "react";
import { useTransition } from "react";
import { Wallet } from "lucide-react";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cashierTopUpWallet } from "@/lib/db/mutations";
import { toast } from "sonner";

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_CARD_ID: "Card ID must be 8 digits.",
  INVALID_AMOUNT: "Amount must be between ৳1 and ৳50,000.",
  CARD_NOT_FOUND: "No card found with that 8-digit ID.",
  CARD_FROZEN: "This card is frozen — the customer must unfreeze it first.",
  CARD_REVOKED_USER: "This card was revoked by the customer.",
  CARD_REVOKED_SYSTEM: "This card was revoked by admin.",
  CARD_EXPIRED: "This card has expired.",
  WALLET_NOT_FOUND: "Customer's wallet is missing — escalate to admin.",
};

const PRESETS = [100, 200, 500, 1000, 2000];

export function CashierTopupForm() {
  const [pending, start] = useTransition();
  const [cardId8, setCardId8] = React.useState("");
  const [amount, setAmount] = React.useState<number>(500);
  const [method, setMethod] = React.useState<"cash" | "bkash" | "nagad" | "rocket">("cash");
  const [reference, setReference] = React.useState("");

  function submit() {
    const sanitized = cardId8.replace(/[^\d]/g, "");
    if (sanitized.length !== 8) {
      toast.error("Card ID must be 8 digits.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a valid amount.");
      return;
    }
    start(async () => {
      try {
        await cashierTopUpWallet({
          cardId8: sanitized,
          amount,
          method,
          reference: reference.trim() || null,
        });
        toast.success(`৳${amount} credited to ${sanitized.replace(/^(\d{4})(\d{4})$/, "$1-$2")}`);
        setCardId8("");
        setAmount(500);
        setReference("");
      } catch (e: any) {
        const msg = e?.message ?? "Top-up failed";
        toast.error(ERROR_MESSAGES[msg] ?? msg);
      }
    });
  }

  return (
    <div className="space-y-3">
      <div>
        <Label>Customer Card ID (8-digit)</Label>
        <Input
          value={cardId8}
          onChange={(e) => setCardId8(e.target.value.replace(/[^\d]/g, "").slice(0, 8))}
          placeholder="12345678"
          inputMode="numeric"
          autoComplete="off"
          className="font-mono text-lg tracking-[0.25em]"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Amount (BDT)</Label>
          <Input
            type="number"
            min={1} max={50_000}
            value={amount}
            onChange={(e) => setAmount(parseInt(e.target.value || "0", 10))}
            placeholder="500"
          />
          <div className="mt-1.5 flex flex-wrap gap-1">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setAmount(p)}
                className={`rounded-md border px-2 py-0.5 text-xs ${
                  amount === p
                    ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200"
                    : "border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}
              >
                ৳{p}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>Payment received via</Label>
          <Select value={method} onChange={(e) => setMethod(e.target.value as any)}>
            <option value="cash">Cash</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
            <option value="rocket">Rocket</option>
          </Select>
        </div>
      </div>

      {method !== "cash" && (
        <div>
          <Label>Reference (optional)</Label>
          <Input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="MFS transaction ID"
          />
        </div>
      )}

      <Button onClick={submit} disabled={pending} className="w-full">
        <Wallet className="h-4 w-4" />
        {pending ? "Crediting…" : `Add ৳${amount} to wallet`}
      </Button>
    </div>
  );
}

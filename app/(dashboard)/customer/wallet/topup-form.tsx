"use client";

import * as React from "react";
import { useTransition } from "react";
import { Smartphone } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { topUpWallet } from "@/lib/db/mutations";
import { bdt } from "@/lib/utils";
import { toast } from "sonner";

export function TopUpForm({ currentBalance }: { currentBalance: number }) {
  const [amount, setAmount] = React.useState(100);
  const [method, setMethod] = React.useState<"bkash" | "nagad" | "rocket">("bkash");
  const [pending, start] = useTransition();

  function submit() {
    start(async () => {
      try {
        await topUpWallet({ amount, mfsProvider: method, mfsTxnId: `${method}-${Date.now()}` });
        toast.success(`${bdt(amount)} credited via ${method}`);
      } catch (e: any) {
        toast.error(e?.message ?? "Top-up failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Top up wallet</CardTitle>
        <CardDescription>Funds credit instantly. Current balance: {bdt(currentBalance)}.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <Label>Amount (BDT)</Label>
          <Input type="number" min={10} max={5000} value={amount} onChange={(e) => setAmount(parseInt(e.target.value || "0"))} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[50, 100, 200, 500, 1000].map((q) => (
              <button key={q} onClick={() => setAmount(q)}
                className="rounded-full border border-slate-200 px-3 py-0.5 text-xs hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                ৳{q}
              </button>
            ))}
          </div>
        </div>
        <div className="md:col-span-2">
          <Label>Payment method</Label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "bkash",  label: "bKash",  color: "from-pink-500 to-pink-600" },
              { id: "nagad",  label: "Nagad",  color: "from-orange-500 to-red-500" },
              { id: "rocket", label: "Rocket", color: "from-purple-600 to-fuchsia-600" },
            ].map((m) => (
              <button key={m.id} onClick={() => setMethod(m.id as any)}
                className={`rounded-md border p-3 text-center text-xs font-medium ${
                  method === m.id
                    ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                    : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                }`}>
                <div className={`mx-auto mb-1 h-7 w-7 rounded-md bg-gradient-to-br ${m.color}`} />
                {m.label}
              </button>
            ))}
          </div>
          <Button onClick={submit} disabled={pending} className="mt-3 w-full">
            <Smartphone className="h-4 w-4" />
            {pending ? "Processing…" : `Top up ${bdt(amount)}`}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

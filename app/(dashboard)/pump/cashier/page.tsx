export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { listCashierTopUpsToday } from "@/lib/db/queries/dashboards";
import { bdt } from "@/lib/utils";
import { CashierTopupForm } from "./topup-form";

export default async function PumpCashierPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const todays = await listCashierTopUpsToday(session.user.id);
  const totalToday = todays.reduce((a, t) => a + Number(t.delta_taka), 0);
  const byMethod = todays.reduce<Record<string, { count: number; total: number }>>((acc, t) => {
    const m = (t.method ?? "cash").toLowerCase();
    acc[m] = acc[m] ?? { count: 0, total: 0 };
    acc[m].count += 1;
    acc[m].total += Number(t.delta_taka);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cashier"
        subtitle="Over-the-counter wallet top-ups & end-of-day cash reconciliation. Each top-up credits the customer's wallet instantly and is recorded in the audit ledger."
        breadcrumbs={[{ label: "Pump", href: "/pump" }, { label: "Cashier" }]}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top up customer wallet</CardTitle>
            <CardDescription>
              Enter the customer's 8-digit Card ID, the amount they paid, and the channel.
              The credit is instant and visible to the customer in their app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CashierTopupForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Today's totals</CardTitle>
            <CardDescription>Top-ups you've taken today, grouped by payment channel.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Total top-ups" value={`${todays.length} · ${bdt(totalToday)}`} highlight />
            {(["cash", "bkash", "nagad", "rocket"] as const).map((m) => (
              <Row
                key={m}
                label={m === "bkash" ? "bKash" : m.charAt(0).toUpperCase() + m.slice(1)}
                value={byMethod[m] ? `${byMethod[m].count} · ${bdt(byMethod[m].total)}` : "—"}
              />
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent top-ups (today)</CardTitle>
          <CardDescription>Sorted newest first. Click a row's card ID to copy.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr><Th>Time</Th><Th>Card</Th><Th>Customer</Th><Th>Amount</Th><Th>Method</Th><Th>Status</Th></Tr>
            </Thead>
            <Tbody>
              {todays.map((t) => (
                <Tr key={t.id}>
                  <Td className="text-xs">
                    {new Date(t.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                  </Td>
                  <Td className="font-mono text-xs">{t.card_id_8?.replace(/^(\d{4})(\d{4})$/, "$1-$2") ?? "—"}</Td>
                  <Td className="text-xs">{t.customer_name ?? "—"}</Td>
                  <Td>{bdt(Number(t.delta_taka))}</Td>
                  <Td className="capitalize text-xs">{t.method ?? "cash"}</Td>
                  <Td><Badge tone="green">credited</Badge></Td>
                </Tr>
              ))}
              {todays.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No top-ups today yet.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-md px-3 py-2 ${
      highlight
        ? "bg-brand-50 dark:bg-brand-900/20"
        : "bg-slate-50 dark:bg-slate-800/50"
    }`}>
      <span className="text-slate-600 dark:text-slate-400">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

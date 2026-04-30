import Link from "next/link";
import { redirect } from "next/navigation";
import { Wallet, Fuel, CreditCard, AlertCircle } from "lucide-react";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { KpiCard } from "@/components/dashboard/kpi";
import { Progress } from "@/components/ui/misc";
import { VerticalBar } from "@/components/charts/charts";
import { getCustomerOverview } from "@/lib/db/queries/dashboards";
import { bdt, formatCardId, litres } from "@/lib/utils";

const monthlyUsage = Array.from({ length: 6 }, (_, i) => ({
  date: new Date(2026, 4 - i, 1).toLocaleDateString("en-CA", { year: "numeric", month: "short" }),
  litres: 110 + Math.round(Math.random() * 60),
}));

export default async function CustomerOverview() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const data = await getCustomerOverview(session.user.id);
  const { card, wallet, quota, vehicles: vList, purposes: pList, recentSales } = data;
  const total = (quota?.allowanceLTotal ?? 0);
  const used = quota?.usedL ?? 0;
  const remaining = Math.max(0, total - used);
  const balance = wallet?.balanceTaka ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${session.user.name ?? "Citizen"}`}
        subtitle="Your fuel card, wallet, and quota — all in one place."
        actions={<Link href="/customer/card"><Button>Order NFC Card</Button></Link>}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard label="Wallet balance" value={bdt(balance)} icon={Wallet} tone="green" />
        <KpiCard label="Quota remaining" value={`${remaining} / ${total} L`} icon={Fuel} tone="brand" />
        <KpiCard
          label={card ? cardLabel(card.state) : "My card"}
          value={card ? formatCardId(card.cardId8) : "—"}
          hint={
            card ? (
              <span className="flex flex-wrap items-center gap-1.5">
                <Badge tone={cardBadgeTone(card.state)}>{prettyState(card.state)}</Badge>
                <Badge tone="slate">
                  {card.hasNfc ? "NFC + printed" : card.hasPrinted ? "Printed" : "Digital"}
                </Badge>
              </span>
            ) : (
              "Not generated yet"
            )
          }
          icon={CreditCard}
          tone={card ? cardKpiTone(card.state) : "default"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Monthly fuel usage</CardTitle>
          </CardHeader>
          <CardContent>
            <VerticalBar
              data={monthlyUsage.reverse()}
              xKey="date"
              bars={[{ key: "litres", label: "Litres", color: "#0E7A3C" }]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quota — this month</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <div className="mb-1 flex justify-between">
                <span>Total quota</span>
                <span className="font-medium">{used} / {total} L</span>
              </div>
              <Progress value={total > 0 ? (used / total) * 100 : 0} />
            </div>
            <div className="space-y-2 pt-2">
              <div className="text-xs uppercase tracking-wide text-slate-500">Breakdown</div>
              {vList.map((v) => (
                <div key={v.id} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                  <span className="capitalize">{v.type.replace("_", " ")} <span className="text-xs text-slate-500">{v.plate}</span></span>
                  <Badge tone="brand">{v.allowanceL} L</Badge>
                </div>
              ))}
              {pList.filter((p) => p.status === "approved").map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                  <span className="capitalize">{p.kind.replace("_", " ")}</span>
                  <Badge tone="brand">{p.allowanceL} L</Badge>
                </div>
              ))}
              {vList.length === 0 && pList.length === 0 && (
                <div className="text-xs text-slate-500">
                  No vehicles or purposes yet — <Link href="/customer/vehicles" className="text-brand-600 hover:underline">add one</Link> to start receiving fuel quota.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent refuels</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100 text-sm dark:divide-slate-800/60">
            {recentSales.length === 0 && (
              <div className="py-4 text-center text-xs text-slate-500">No refuels yet.</div>
            )}
            {recentSales.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-medium">{s.fuelType.toUpperCase()}</div>
                  <div className="text-xs text-slate-500">{new Date(s.dispensedAt).toLocaleString()}</div>
                </div>
                <div className="text-right">
                  <div className="font-medium">{litres(s.litres)}</div>
                  <div className="text-xs text-slate-500">{bdt(s.takaCharged)}</div>
                </div>
              </div>
            ))}
          </div>
          <Link href="/customer/sales" className="mt-3 inline-block">
            <Button variant="outline" size="sm">View all</Button>
          </Link>
        </CardContent>
      </Card>

      {balance < 50 && (
        <Card className="border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/20">
          <CardContent className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm">
              <div className="font-medium">Wallet running low — top up before next refuel</div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                You have {bdt(balance)} left. Top up via bKash, Nagad, or Rocket — instant credit.
              </div>
            </div>
            <Link href="/customer/wallet" className="ml-auto"><Button size="sm">Top up wallet</Button></Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function prettyState(state: string) {
  switch (state) {
    case "active": return "Active";
    case "frozen": return "Frozen";
    case "revoked_user": return "Revoked (lost / stolen)";
    case "revoked_system": return "Revoked by admin";
    case "expired": return "Expired";
    default: return state;
  }
}

function cardBadgeTone(state: string): "green" | "amber" | "red" | "slate" {
  if (state === "active") return "green";
  if (state === "frozen") return "amber";
  if (state.startsWith("revoked") || state === "expired") return "red";
  return "slate";
}

function cardKpiTone(state: string): "green" | "amber" | "red" | "default" {
  if (state === "active") return "green";
  if (state === "frozen") return "amber";
  if (state.startsWith("revoked") || state === "expired") return "red";
  return "default";
}

function cardLabel(state: string) {
  if (state === "active") return "My card";
  if (state === "frozen") return "Card frozen";
  if (state.startsWith("revoked")) return "Card revoked";
  if (state === "expired") return "Card expired";
  return "My card";
}

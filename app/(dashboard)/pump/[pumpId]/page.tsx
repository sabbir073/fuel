import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Building2, Fuel, Receipt, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { getPumpDetail, getPumpAggregates } from "@/lib/db/queries/admin";
import { bdt, litres, timeAgo } from "@/lib/utils";

/** Owner-side pump detail. Read-only for the owner — to *edit* the BPC code,
 *  district, owner assignment, etc. you still need to be admin. The data is the
 *  same as the admin detail page; the difference is who can see it and the
 *  absence of edit/delete controls. */
export default async function PumpOwnerDetailPage({ params }: { params: Promise<{ pumpId: string }> }) {
  const { pumpId } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const pump = await getPumpDetail(pumpId);
  if (!pump) notFound();

  // Strict ownership check — pump owners can only view their own pumps. If they
  // try a UUID for someone else's pump (or a typo), behave like a 404.
  if (pump.ownerId !== session.user.id) {
    notFound();
  }

  const agg = await getPumpAggregates(pumpId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={pump.name}
        subtitle={`${pump.district} · ${pump.upazila} · ${pump.bpcCode}`}
        breadcrumbs={[
          { label: "Pump", href: "/pump" },
          { label: pump.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={pump.status === "active" ? "green" : "red"}>{pump.status}</Badge>
            <Link href="/pump"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4" />Back</Button></Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Sales today" value={Number(agg.today?.cnt ?? 0)} icon={Fuel} tone="brand" />
        <KpiCard label="Litres today" value={litres(Number(agg.today?.litres ?? 0))} icon={Fuel} />
        <KpiCard label="Sales (MTD)" value={Number(agg.mtd?.cnt ?? 0)} icon={Receipt} tone="green" />
        <KpiCard
          label="Compliance score"
          value={pump.complianceScore}
          icon={ShieldCheck}
          tone={pump.complianceScore > 90 ? "green" : pump.complianceScore > 70 ? "amber" : "red"}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pump info</CardTitle>
            <CardDescription>To edit any of these fields, contact your BPC admin.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Name" value={pump.name} />
            <Row label="BPC code" value={<span className="font-mono">{pump.bpcCode}</span>} />
            <Row label="District" value={pump.district} />
            <Row label="Upazila" value={pump.upazila} />
            <Row
              label="Geo"
              value={pump.geoLat && pump.geoLng
                ? <span className="font-mono text-xs">{pump.geoLat.toFixed(4)}, {pump.geoLng.toFixed(4)}</span>
                : <span className="text-slate-400">—</span>}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent reconciliation</CardTitle></CardHeader>
          <CardContent>
            {agg.recon.length === 0 && <div className="text-sm text-slate-500">No recon records.</div>}
            <ul className="space-y-2 text-sm">
              {agg.recon.map((r: any) => (
                <li key={r.id} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
                  <div>
                    <div className="font-medium">{new Date(r.date).toLocaleDateString()}</div>
                    <div className="text-xs text-slate-500">Variance {Number(r.variancePct).toFixed(2)}%</div>
                  </div>
                  <Badge tone={r.status === "ok" ? "green" : r.status === "flagged" ? "amber" : "red"}>{r.status}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent sales (last 20)</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>When</Th><Th>Card</Th><Th>Fuel</Th><Th>Litres</Th><Th>Taka</Th><Th>Method</Th><Th>Status</Th></Tr></Thead>
            <Tbody>
              {agg.recentSales.map((s: any) => (
                <Tr key={s.id}>
                  <Td className="text-xs">{timeAgo(s.dispensedAt)}</Td>
                  <Td className="font-mono text-xs">{s.cardId8Snapshot}</Td>
                  <Td className="capitalize">{s.fuelType}</Td>
                  <Td>{litres(Number(s.litres))}</Td>
                  <Td>{bdt(Number(s.takaCharged))}</Td>
                  <Td className="text-xs">{s.entryMethod}</Td>
                  <Td>
                    <Badge tone={s.quotaStatus === "exceeded" ? "amber" : "green"}>{s.quotaStatus}</Badge>
                  </Td>
                </Tr>
              ))}
              {agg.recentSales.length === 0 && (
                <Tr><Td colSpan={7} className="text-center text-xs text-slate-500">No sales yet.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Incoming dispatches</CardTitle></CardHeader>
        <CardContent>
          {agg.incomingDispatches.length === 0 && <div className="text-sm text-slate-500">No dispatches.</div>}
          <ul className="space-y-2">
            {agg.incomingDispatches.map((d: any) => (
              <li key={d.id} className="flex items-center justify-between rounded-md border border-slate-200 px-4 py-3 dark:border-slate-800">
                <div>
                  <div className="font-medium">{d.fuelType.toUpperCase()} · {litres(d.volumeL)}</div>
                  <div className="text-xs text-slate-500 font-mono">{d.arcCode}</div>
                </div>
                <Badge tone={d.status === "closed" ? "green" : d.status === "in_transit" ? "blue" : "amber"}>
                  {d.status.replace("_", " ")}
                </Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
      <span className="text-slate-600 dark:text-slate-400">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

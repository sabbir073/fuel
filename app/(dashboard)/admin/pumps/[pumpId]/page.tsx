import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Fuel, Receipt, ShieldCheck } from "lucide-react";
import { getPumpDetail, getPumpAggregates } from "@/lib/db/queries/admin";
import { listEligiblePumpOwners } from "@/lib/db/queries/dashboards";
import { bdt, litres, timeAgo } from "@/lib/utils";
import { PumpDetailActions } from "./pump-detail-actions";
import { PumpEditCard } from "./pump-edit-card";

export default async function PumpDetailPage({ params }: { params: Promise<{ pumpId: string }> }) {
  const { pumpId } = await params;
  const [pump, owners] = await Promise.all([
    getPumpDetail(pumpId),
    listEligiblePumpOwners(),
  ]);
  if (!pump) notFound();

  const agg = await getPumpAggregates(pumpId);

  return (
    <div className="space-y-6">
      <PageHeader
        title={pump.name}
        subtitle={`${pump.district} · ${pump.upazila} · ${pump.bpcCode}`}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Pumps", href: "/admin/pumps" },
          { label: pump.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Badge tone={pump.status === "active" ? "green" : "red"}>{pump.status}</Badge>
            <PumpDetailActions pumpId={pump.id} status={pump.status} />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Sales today" value={Number(agg.today?.cnt ?? 0)} icon={Fuel} tone="brand" />
        <KpiCard label="Litres today" value={litres(Number(agg.today?.litres ?? 0))} icon={Fuel} />
        <KpiCard label="Sales (MTD)" value={Number(agg.mtd?.cnt ?? 0)} icon={Receipt} tone="green" />
        <KpiCard label="Compliance score" value={pump.complianceScore} icon={ShieldCheck}
          tone={pump.complianceScore > 90 ? "green" : pump.complianceScore > 70 ? "amber" : "red"} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <PumpEditCard
          pump={{
            id: pump.id,
            name: pump.name,
            bpcCode: pump.bpcCode,
            district: pump.district,
            upazila: pump.upazila,
            ownerUserId: pump.ownerId ?? null,
            geoLat: pump.geoLat ?? null,
            geoLng: pump.geoLng ?? null,
          }}
          owners={owners}
        />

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


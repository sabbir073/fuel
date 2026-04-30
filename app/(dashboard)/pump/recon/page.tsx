import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { db } from "@/db/client";
import { eq, desc } from "drizzle-orm";
import { reconciliationRecords, pumps } from "@/db/schema";
import { ShieldCheck, Calculator, AlertCircle } from "lucide-react";
import { ReconForm } from "./recon-form";

export default async function PumpReconPage() {
  const recent = await db
    .select({
      id: reconciliationRecords.id,
      pumpId: reconciliationRecords.pumpId,
      pumpName: pumps.name,
      date: reconciliationRecords.date,
      dipstickOpen: reconciliationRecords.dipstickOpenL,
      dipstickClose: reconciliationRecords.dipstickCloseL,
      totalizerOpen: reconciliationRecords.totalizerOpen,
      totalizerClose: reconciliationRecords.totalizerClose,
      recordedSalesL: reconciliationRecords.recordedSalesL,
      varianceL: reconciliationRecords.varianceL,
      variancePct: reconciliationRecords.variancePct,
      status: reconciliationRecords.status,
    })
    .from(reconciliationRecords)
    .innerJoin(pumps, eq(pumps.id, reconciliationRecords.pumpId))
    .orderBy(desc(reconciliationRecords.date))
    .limit(20);

  const allPumps = await db.select({ id: pumps.id, name: pumps.name, code: pumps.bpcCode }).from(pumps);

  const stats = {
    flagged: recent.filter((r) => r.status === "flagged").length,
    suspended: recent.filter((r) => r.status === "suspended").length,
    median: recent.length ? recent.map((r) => Number(r.variancePct)).sort()[Math.floor(recent.length / 2)] : 0,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reconciliation"
        subtitle="3-way: dipstick + totalizer + recorded sales must agree within tolerance."
        breadcrumbs={[{ label: "Pump", href: "/pump" }, { label: "Reconciliation" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard label="Recent flags" value={stats.flagged} icon={AlertCircle} tone="amber" />
        <KpiCard label="Recent suspensions" value={stats.suspended} icon={ShieldCheck} tone={stats.suspended > 0 ? "red" : "green"} />
        <KpiCard label="Median variance %" value={stats.median.toFixed(2) + "%"} icon={Calculator} />
      </div>

      <ReconForm pumps={allPumps} />

      <Card>
        <CardHeader><CardTitle>Recent reconciliation records</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr>
                <Th>Date</Th><Th>Pump</Th><Th>Dipstick (open → close)</Th><Th>Totalizer Δ</Th>
                <Th>Sales L</Th><Th>Variance</Th><Th>Status</Th>
              </Tr>
            </Thead>
            <Tbody>
              {recent.map((r) => (
                <Tr key={r.id}>
                  <Td>{new Date(r.date).toLocaleDateString()}</Td>
                  <Td>{r.pumpName}</Td>
                  <Td>{r.dipstickOpen.toLocaleString()} → {r.dipstickClose.toLocaleString()}</Td>
                  <Td>{(r.totalizerClose - r.totalizerOpen).toLocaleString()}</Td>
                  <Td>{r.recordedSalesL.toLocaleString()}</Td>
                  <Td className={Number(r.variancePct) > 0.3 ? "text-status-amber" : ""}>
                    {Number(r.variancePct).toFixed(2)}%
                  </Td>
                  <Td>
                    <Badge tone={r.status === "ok" ? "green" : r.status === "flagged" ? "amber" : "red"}>
                      {r.status}
                    </Badge>
                  </Td>
                </Tr>
              ))}
              {recent.length === 0 && (
                <Tr><Td colSpan={7} className="text-center text-xs text-slate-500">No records.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

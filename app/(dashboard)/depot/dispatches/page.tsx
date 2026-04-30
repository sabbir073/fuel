import { db } from "@/db/client";
import { eq } from "drizzle-orm";
import { depots, pumps, tankers } from "@/db/schema";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { listDispatchesWithJoins } from "@/lib/db/queries/admin";
import { litres, timeAgo } from "@/lib/utils";
import { DispatchForm } from "./dispatch-form";
import { DispatchActions } from "./dispatch-actions";

export default async function DispatchesPage() {
  const [list, allDepots, allPumps, allTankers] = await Promise.all([
    listDispatchesWithJoins(),
    db.select().from(depots),
    db.select().from(pumps),
    db.select().from(tankers).where(eq(tankers.status, "idle")),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dispatches"
        subtitle="EU EMCS-style ARC. Each dispatch is closed only after PumpReceipt is filed."
        breadcrumbs={[{ label: "Depot", href: "/depot" }, { label: "Dispatches" }]}
      />

      <DispatchForm
        depots={allDepots.map((d) => ({ id: d.id, label: d.name }))}
        pumps={allPumps.map((p) => ({ id: p.id, label: `${p.name} · ${p.district}` }))}
        tankers={allTankers.map((t) => ({ id: t.id, label: `${t.plate} · ${t.capacityL.toLocaleString()} L` }))}
      />

      <Card>
        <CardHeader><CardTitle>Recent dispatches ({list.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr>
                <Th>ARC</Th><Th>Tanker</Th><Th>Depot → Pump</Th><Th>Fuel</Th>
                <Th>Volume</Th><Th>Dispatched</Th><Th>Status</Th><Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {list.map((d) => (
                <Tr key={d.id}>
                  <Td className="font-mono text-xs">{d.arc}</Td>
                  <Td>{d.tankerPlate ?? "—"}</Td>
                  <Td className="text-xs">
                    <div>{d.depotName ?? "—"}</div>
                    <div className="text-slate-500">↓ {d.pumpName ?? "—"}</div>
                  </Td>
                  <Td className="capitalize">{d.fuelType}</Td>
                  <Td>{litres(d.volumeL)}</Td>
                  <Td className="text-xs text-slate-500">{timeAgo(d.dispatchedAt)}</Td>
                  <Td>
                    <Badge tone={
                      d.status === "closed" ? "green" :
                      d.status === "in_transit" ? "blue" :
                      d.status === "discharging" ? "amber" :
                      d.status === "alerted" ? "red" : "slate"
                    }>
                      {d.status.replace("_", " ")}
                    </Badge>
                  </Td>
                  <Td><DispatchActions dispatchId={d.id} status={d.status} volumeL={d.volumeL} /></Td>
                </Tr>
              ))}
              {list.length === 0 && (
                <Tr><Td colSpan={8} className="text-center text-xs text-slate-500">No dispatches yet.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

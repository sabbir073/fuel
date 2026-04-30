import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Download, Filter } from "lucide-react";
import { listAuditEvents } from "@/lib/db/queries/dashboards";
import { db } from "@/db/client";
import { eq, inArray } from "drizzle-orm";
import { users } from "@/db/schema";
import { timeAgo } from "@/lib/utils";

export default async function AuditLogPage() {
  const events = await listAuditEvents(100);
  const actorIds = Array.from(new Set(events.map((e) => e.actorUserId).filter(Boolean) as string[]));
  const actorMap = new Map<string, string>();
  if (actorIds.length) {
    const rows = await db.select({ id: users.id, name: users.name, email: users.email })
      .from(users).where(inArray(users.id, actorIds));
    for (const r of rows) actorMap.set(r.id, r.name ?? r.email ?? r.id);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        subtitle="Append-only signed ledger. DPO + Security Auditor can query but not edit."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Audit Log" }]}
        actions={
          <>
            <Button variant="outline" disabled><Filter className="h-4 w-4" /> Filter</Button>
            <Button variant="outline" disabled><Download className="h-4 w-4" /> Export PDF</Button>
          </>
        }
      />

      <Card>
        <CardContent>
          <Table>
            <Thead>
              <Tr>
                <Th>When</Th><Th>Actor</Th><Th>Action</Th><Th>Resource</Th><Th>Target</Th><Th>Signature</Th>
              </Tr>
            </Thead>
            <Tbody>
              {events.map((e) => (
                <Tr key={e.id}>
                  <Td className="text-xs text-slate-500">{timeAgo(e.createdAt)}</Td>
                  <Td className="font-medium">{actorMap.get(e.actorUserId ?? "") ?? "system"}</Td>
                  <Td><Badge tone="brand" className="font-mono">{e.action}</Badge></Td>
                  <Td className="text-xs">{e.resource}</Td>
                  <Td className="font-mono text-xs text-slate-500">{(e.targetId ?? "").slice(0, 8)}…</Td>
                  <Td className="font-mono text-[10px] text-slate-400">{(e.signature ?? "").slice(0, 12)}…</Td>
                </Tr>
              ))}
              {events.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No events.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

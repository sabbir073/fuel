import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Plus, Building2 } from "lucide-react";
import { listAllPumpsWithStats } from "@/lib/db/queries/admin";
import { PumpRowActions } from "./pump-actions";

export default async function AdminPumpsPage() {
  const list = await listAllPumpsWithStats();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pumps"
        subtitle="All NSFS-enabled fuel pumps. Suspend, activate, or assign owners."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Pumps" }]}
        actions={
          <Link href="/admin/pumps/new">
            <Button><Plus className="h-4 w-4" /> New pump</Button>
          </Link>
        }
      />

      <Card>
        <CardContent>
          <Table>
            <Thead><Tr>
              <Th>Pump</Th><Th>District</Th><Th>Owner</Th><Th>Compliance</Th><Th>Status</Th><Th></Th>
            </Tr></Thead>
            <Tbody>
              {list.map((p) => (
                <Tr key={p.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                        <Building2 className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-slate-500 font-mono">{p.bpcCode}</div>
                      </div>
                    </div>
                  </Td>
                  <Td>{p.district}<span className="text-xs text-slate-500"> · {p.upazila}</span></Td>
                  <Td>
                    {p.ownerName ? (
                      <div>
                        <div className="text-sm">{p.ownerName}</div>
                        <div className="text-xs text-slate-500">{p.ownerEmail}</div>
                      </div>
                    ) : <span className="text-xs text-slate-400">—</span>}
                  </Td>
                  <Td>
                    <Badge tone={p.complianceScore > 90 ? "green" : p.complianceScore > 70 ? "amber" : "red"}>
                      {p.complianceScore}
                    </Badge>
                  </Td>
                  <Td>
                    <Badge tone={p.status === "active" ? "green" : p.status === "suspended" ? "red" : "amber"}>
                      {p.status}
                    </Badge>
                  </Td>
                  <Td><PumpRowActions pumpId={p.id} status={p.status} /></Td>
                </Tr>
              ))}
              {list.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No pumps registered.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

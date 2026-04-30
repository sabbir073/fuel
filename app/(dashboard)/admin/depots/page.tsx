import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Database, Plus } from "lucide-react";
import { listAllDepotsWithStats } from "@/lib/db/queries/admin";

export default async function AdminDepotsPage() {
  const list = await listAllDepotsWithStats();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Depots"
        subtitle="National depot infrastructure. Manage depots and their managers."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Depots" }]}
        actions={
          <Link href="/admin/depots/new">
            <Button><Plus className="h-4 w-4" /> New depot</Button>
          </Link>
        }
      />

      <Card>
        <CardHeader><CardTitle>All depots ({list.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr>
              <Th>Depot</Th><Th>BPC code</Th><Th>District</Th><Th>Manager</Th><Th></Th>
            </Tr></Thead>
            <Tbody>
              {list.map((d) => (
                <Tr key={d.id}>
                  <Td>
                    <Link href={`/admin/depots/${d.id}`} className="flex items-center gap-3 hover:opacity-80">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                        <Database className="h-4 w-4" />
                      </div>
                      <span className="font-medium">{d.name}</span>
                    </Link>
                  </Td>
                  <Td className="font-mono text-xs">{d.bpcCode}</Td>
                  <Td>{d.district}</Td>
                  <Td>
                    {d.managerName ? (
                      <div>
                        <div className="text-sm">{d.managerName}</div>
                        <div className="text-xs text-slate-500">{d.managerEmail}</div>
                      </div>
                    ) : <span className="text-xs text-slate-400">—</span>}
                  </Td>
                  <Td>
                    <Link href={`/admin/depots/${d.id}`}>
                      <Button size="sm" variant="outline">Manage</Button>
                    </Link>
                  </Td>
                </Tr>
              ))}
              {list.length === 0 && (
                <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No depots.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

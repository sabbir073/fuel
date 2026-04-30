import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { CreditCard, Search } from "lucide-react";
import { listAllCards } from "@/lib/db/queries/admin";
import { CardRowActions } from "./card-actions";
import { formatCardId } from "@/lib/utils";

export default async function AdminCardsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const list = await listAllCards(sp.q);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fuel Cards"
        subtitle="All issued NSFS cards. Search by 8-digit ID or holder, suspend or revoke from system side."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Cards" }]}
      />

      <Card>
        <CardContent>
          <form className="mb-4 flex items-center gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input name="q" defaultValue={sp.q ?? ""} placeholder="Card ID, name, or email" className="pl-9" />
            </div>
          </form>
          <Table>
            <Thead><Tr><Th>Card ID</Th><Th>Holder</Th><Th>Tier</Th><Th>State</Th><Th>Issued</Th><Th></Th></Tr></Thead>
            <Tbody>
              {list.map((c) => (
                <Tr key={c.id}>
                  <Td>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                        <CreditCard className="h-4 w-4" />
                      </div>
                      <span className="font-mono">{formatCardId(c.cardId8)}</span>
                    </div>
                  </Td>
                  <Td>
                    <div>
                      <div className="text-sm">{c.userName ?? "—"}</div>
                      <div className="text-xs text-slate-500">{c.userEmail ?? "—"}</div>
                    </div>
                  </Td>
                  <Td>
                    <div className="flex gap-1">
                      {c.hasNfc && <Badge tone="brand">NFC</Badge>}
                      {c.hasPrinted && <Badge tone="slate">Printed</Badge>}
                      {!c.hasNfc && !c.hasPrinted && <Badge tone="slate">Digital</Badge>}
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={c.state === "active" ? "green" : c.state.startsWith("revoked") ? "red" : "amber"}>
                      {c.state}
                    </Badge>
                  </Td>
                  <Td className="text-xs text-slate-500">
                    {new Date(c.issuedAt).toLocaleDateString()}
                  </Td>
                  <Td><CardRowActions cardId={c.id} state={c.state} /></Td>
                </Tr>
              ))}
              {list.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No cards.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

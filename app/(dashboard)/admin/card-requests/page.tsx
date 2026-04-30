import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { listPendingCardRequestsAdmin, listAllCardRequestsAdmin } from "@/lib/db/queries/customers";
import { formatCardId, timeAgo } from "@/lib/utils";
import { RequestActions } from "./request-actions";

export default async function AdminCardRequestsPage() {
  const [pending, history] = await Promise.all([
    listPendingCardRequestsAdmin(),
    listAllCardRequestsAdmin(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Card Requests"
        subtitle="Review citizen requests to restore a revoked card or order a fresh replacement after loss/theft."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Card Requests" }]}
      />

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Pending ({pending.length})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <Card>
            <CardContent>
              <Table>
                <Thead><Tr>
                  <Th>Request</Th><Th>Type</Th><Th>User</Th><Th>Old card</Th><Th>Reason</Th><Th>Submitted</Th><Th></Th>
                </Tr></Thead>
                <Tbody>
                  {pending.map((r) => (
                    <Tr key={r.id}>
                      <Td className="font-mono text-xs">{r.id.slice(0, 8)}…</Td>
                      <Td>
                        <Badge tone={r.kind === "restore" ? "blue" : "amber"}>
                          {r.kind === "restore" ? "Restore" : "Replace"}
                        </Badge>
                      </Td>
                      <Td>
                        <div className="font-medium">{r.userName ?? "—"}</div>
                        <div className="text-xs text-slate-500">{r.userEmail ?? "—"}</div>
                      </Td>
                      <Td className="font-mono text-xs">
                        {r.oldCardId8 ? formatCardId(r.oldCardId8) : "—"}
                      </Td>
                      <Td className="max-w-xs text-xs text-slate-600 dark:text-slate-400">{r.reason ?? "—"}</Td>
                      <Td className="text-xs text-slate-500">{timeAgo(r.createdAt)}</Td>
                      <Td>
                        <RequestActions requestId={r.id} kind={r.kind} />
                      </Td>
                    </Tr>
                  ))}
                  {pending.length === 0 && (
                    <Tr><Td colSpan={7} className="text-center text-xs text-slate-500">No pending requests.</Td></Tr>
                  )}
                </Tbody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader><CardTitle>All requests (recent)</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <Thead><Tr>
                  <Th>When</Th><Th>Type</Th><Th>User</Th><Th>Old card</Th><Th>Status</Th><Th>Decision</Th>
                </Tr></Thead>
                <Tbody>
                  {history.map((r) => (
                    <Tr key={r.id}>
                      <Td className="text-xs">{timeAgo(r.createdAt)}</Td>
                      <Td>
                        <Badge tone={r.kind === "restore" ? "blue" : "amber"}>
                          {r.kind}
                        </Badge>
                      </Td>
                      <Td>{r.userName ?? "—"}</Td>
                      <Td className="font-mono text-xs">{r.oldCardId8 ? formatCardId(r.oldCardId8) : "—"}</Td>
                      <Td>
                        <Badge tone={
                          r.status === "approved" || r.status === "fulfilled" ? "green" :
                          r.status === "rejected" ? "red" : "amber"
                        }>
                          {r.status}
                        </Badge>
                      </Td>
                      <Td className="text-xs text-slate-500">{r.decisionNote ?? "—"}</Td>
                    </Tr>
                  ))}
                  {history.length === 0 && (
                    <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No requests yet.</Td></Tr>
                  )}
                </Tbody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

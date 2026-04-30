import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { listPendingPurposes } from "@/lib/db/queries/dashboards";
import { ApprovalQueue } from "./approval-queue";

export default async function ApprovalsPage() {
  const pending = await listPendingPurposes();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approval Queue"
        subtitle="Verify supporting documents, geo-pins, and prior history before approving a purpose card."
        breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "Approvals" }]}
      />

      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Pending ({pending.length})</TabsTrigger>
          <TabsTrigger value="approved">Approved (last 30d)</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <Card><CardContent><ApprovalQueue items={pending.map((p) => ({
            id: p.id,
            userName: p.userName ?? "—",
            kind: p.kind,
            allowanceL: p.allowanceL,
            refDocUrl: p.refDocUrl ?? "",
            createdAt: p.createdAt.toISOString(),
          }))} /></CardContent></Card>
        </TabsContent>

        <TabsContent value="approved">
          <Card>
            <CardHeader><CardTitle>Approved purpose cards</CardTitle></CardHeader>
            <CardContent className="text-sm text-slate-500 dark:text-slate-400">
              See the customer's purposes table for the full record. Approved counts will be wired to a separate query in a follow-up.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

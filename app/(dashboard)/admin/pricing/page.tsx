import { db } from "@/db/client";
import { eq, desc } from "drizzle-orm";
import { systemConfig, pricingHistory, users } from "@/db/schema";
import { PageHeader } from "@/components/ui/misc";
import { PricingForm } from "./pricing-form";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { timeAgo, bdt } from "@/lib/utils";

export default async function PricingPage() {
  const cfgRow = (await db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1))[0];
  const history = await db
    .select({
      id: pricingHistory.id,
      field: pricingHistory.field,
      beforeValue: pricingHistory.beforeValue,
      afterValue: pricingHistory.afterValue,
      reason: pricingHistory.reason,
      changedAt: pricingHistory.changedAt,
      changedBy: users.name,
    })
    .from(pricingHistory)
    .leftJoin(users, eq(users.id, pricingHistory.changedBy))
    .orderBy(desc(pricingHistory.changedAt))
    .limit(20);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing & Fees"
        subtitle="All money-related parameters. Every change is signed, audit-logged, and propagates to tablets on next sync."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Pricing & Fees" }]}
      />

      {cfgRow && <PricingForm config={cfgRow as any} />}

      <Card>
        <CardHeader><CardTitle>Recent pricing changes</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>When</Th><Th>Editor</Th><Th>Field</Th><Th>Before → After</Th><Th>Reason</Th></Tr></Thead>
            <Tbody>
              {history.map((h) => (
                <Tr key={h.id}>
                  <Td className="text-xs">{timeAgo(h.changedAt)}</Td>
                  <Td>{h.changedBy ?? "—"}</Td>
                  <Td className="font-mono text-xs">{h.field}</Td>
                  <Td className="text-xs">{JSON.stringify(h.beforeValue)} → {JSON.stringify(h.afterValue)}</Td>
                  <Td className="text-xs">{h.reason}</Td>
                </Tr>
              ))}
              {history.length === 0 && (
                <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No changes yet.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

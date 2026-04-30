import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { listAllCardOrders } from "@/lib/db/queries/customers";
import { timeAgo, bdt } from "@/lib/utils";
import { CardOrderActions } from "./card-order-actions";

const TONE: Record<string, "amber" | "green" | "red" | "blue" | "slate" | "brand"> = {
  pending_payment: "amber",
  paid: "amber",
  in_production: "blue",
  ready_pickup: "blue",
  shipped: "brand",
  delivered: "green",
  cancelled: "red",
};

export default async function AdminCardOrdersPage() {
  const orders = await listAllCardOrders();

  const buckets: Record<string, number> = {};
  for (const o of orders) buckets[o.status] = (buckets[o.status] ?? 0) + 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Card orders"
        subtitle="Citizen-placed card orders. Move them through the production → shipping → delivered pipeline."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Card orders" }]}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {(["pending_payment", "paid", "in_production", "ready_pickup", "shipped", "delivered", "cancelled"] as const).map((k) => (
          <div key={k} className="rounded-md border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs uppercase tracking-wide text-slate-500">{k.replace("_", " ")}</div>
            <div className="mt-1 text-2xl font-semibold">{buckets[k] ?? 0}</div>
          </div>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>All orders ({orders.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr>
              <Th>Customer</Th><Th>Kind</Th><Th>Fee</Th><Th>Status</Th><Th>Tracking</Th><Th>Ordered</Th><Th></Th>
            </Tr></Thead>
            <Tbody>
              {orders.map((o) => (
                <Tr key={o.id}>
                  <Td>
                    <div className="font-medium">{o.user_name ?? "(no name)"}</div>
                    <div className="text-xs text-slate-500">{o.user_email ?? "—"}</div>
                    {o.card_id_8 && (
                      <div className="text-xs font-mono text-slate-400">card {o.card_id_8.replace(/^(\d{4})(\d{4})$/, "$1-$2")}</div>
                    )}
                  </Td>
                  <Td className="capitalize">{o.kind.replace("_", " ")}</Td>
                  <Td>{bdt(o.fee_taka)}</Td>
                  <Td><Badge tone={TONE[o.status] ?? "slate"}>{o.status.replace("_", " ")}</Badge></Td>
                  <Td className="text-xs">
                    {o.tracking_id ? (
                      <div>
                        <div className="font-mono">{o.tracking_id}</div>
                        {o.courier_partner && <div className="text-slate-500">{o.courier_partner}</div>}
                      </div>
                    ) : <span className="text-slate-400">—</span>}
                  </Td>
                  <Td className="text-xs text-slate-500">{timeAgo(o.ordered_at)}</Td>
                  <Td>
                    <CardOrderActions orderId={o.id} status={o.status} />
                  </Td>
                </Tr>
              ))}
              {orders.length === 0 && (
                <Tr><Td colSpan={7} className="text-center text-xs text-slate-500">No card orders yet.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

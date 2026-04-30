import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { SimpleLineChart, VerticalBar } from "@/components/charts/charts";
import { litres } from "@/lib/utils";
import { getDepotStock } from "@/lib/db/queries/admin";

const FUEL_CAPACITY_DEFAULT: Record<string, number> = {
  diesel: 1_500_000, petrol: 800_000, octane: 600_000, kerosene: 400_000, cng: 1_200_000,
};

export default async function DepotStockPage() {
  const stock = await getDepotStock();

  const trend = await db.execute<{ day: string; diesel: number; petrol: number; octane: number; kerosene: number }>(sql`
    select date_trunc('day', dispatched_at)::date::text as day,
           coalesce(sum(case when fuel_type='diesel'   then volume_l else 0 end), 0)::int as diesel,
           coalesce(sum(case when fuel_type='petrol'   then volume_l else 0 end), 0)::int as petrol,
           coalesce(sum(case when fuel_type='octane'   then volume_l else 0 end), 0)::int as octane,
           coalesce(sum(case when fuel_type='kerosene' then volume_l else 0 end), 0)::int as kerosene
    from depot_dispatches
    where dispatched_at >= now() - interval '30 days'
    group by 1 order by 1
  `);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Stock"
        subtitle="Outbound by fuel type. (Tank-level meter readings will live here once IoT is wired in Phase 2.)"
        breadcrumbs={[{ label: "Depot", href: "/depot" }, { label: "Stock" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stock.map((s) => {
          const capacity = FUEL_CAPACITY_DEFAULT[s.fuel_type] ?? 1_000_000;
          const remaining = Math.max(0, capacity - Number(s.outbound_total));
          const pct = Math.round((remaining / capacity) * 100);
          return (
            <Card key={s.fuel_type}>
              <CardContent>
                <div className="flex items-baseline justify-between">
                  <div className="text-sm font-medium capitalize text-slate-500">{s.fuel_type}</div>
                  <Badge tone={pct < 30 ? "red" : pct < 60 ? "amber" : "green"}>{pct}%</Badge>
                </div>
                <div className="mt-2 text-2xl font-semibold">{litres(remaining, { compact: true })}</div>
                <div className="text-xs text-slate-500">of {litres(capacity, { compact: true })} capacity</div>
                <Progress value={pct} className="mt-3" />
                <div className="mt-2 text-xs text-slate-500">{s.dispatch_count} dispatches in 30d · {litres(Number(s.outbound_total), { compact: true })} outbound</div>
              </CardContent>
            </Card>
          );
        })}
        {stock.length === 0 && (
          <Card><CardContent className="text-sm text-slate-500">No outbound activity in the last 30 days.</CardContent></Card>
        )}
      </div>

      <Card>
        <CardHeader><CardTitle>Outbound trend (last 30 days)</CardTitle></CardHeader>
        <CardContent>
          <SimpleLineChart
            data={(trend as any).rows ?? trend}
            keys={[
              { key: "diesel", label: "Diesel", color: "#0E7A3C" },
              { key: "petrol", label: "Petrol", color: "#3FB46A" },
              { key: "octane", label: "Octane", color: "#65DA8C" },
              { key: "kerosene", label: "Kerosene", color: "#D32F2F" },
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}

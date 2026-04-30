import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { KpiCard } from "@/components/dashboard/kpi";
import { MapPin, ClipboardList, Camera, AlertCircle, AlertTriangle } from "lucide-react";
import { getOfficerScope } from "@/lib/db/queries/dashboards";
import { systemConfig } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** Deterministic daily-randomised pump pick based on pump.id + today's date.
 *  Same seed produces the same pick all day, then changes overnight. */
function priorityForVariance(variance: number, flagPct: number): "high" | "med" | "low" {
  if (variance >= flagPct) return "high";
  if (variance >= flagPct * 0.5) return "med";
  return "low";
}

export default async function InspectorPage({
  searchParams,
}: {
  searchParams: Promise<{ district?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const sp = await searchParams;

  const officerScope = await getOfficerScope(session.user.id);
  const district = sp.district ?? officerScope.district;

  const cfg = (await db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1))[0];
  const coverageTargetPct = Number(cfg?.inspectorCoveragePctPerDay ?? 20);
  const flagPct = Number(cfg?.reconFlagPct ?? 0.3);

  // Build the daily audit list. We pick the top-priority pumps by recon variance
  // for the inspector's district (or system-wide if no scope), capping at 5–10
  // pumps per day so it stays a manageable workload.
  const districtFilter = district ? sql`where p.district = ${district}` : sql``;

  const audited = await db.execute<{ recon_today: number; total_pumps: number; recent_variance: number }>(sql`
    with today as (select date_trunc('day', now()) as start_at)
    select
      (select count(distinct pump_id)::int from reconciliation_records, today
       where reconciliation_records.date >= today.start_at
         and pump_id in (select id from pumps ${districtFilter})) as recon_today,
      (select count(*)::int from pumps p ${districtFilter})       as total_pumps,
      (select coalesce(avg(abs(variance_pct)), 0)::float from reconciliation_records
       where date >= now() - interval '30 days'
         and pump_id in (select id from pumps p ${districtFilter}))  as recent_variance
  `);
  const stats = ((audited as any).rows ?? audited)[0] ?? { recon_today: 0, total_pumps: 0, recent_variance: 0 };

  const todaysList = await db.execute<{
    id: string; bpc_code: string; name: string; district: string; upazila: string;
    last_variance: number | null; last_recon_at: Date | null;
    days_since_recon: number | null; compliance: number;
  }>(sql`
    with today_seed as (
      select extract(epoch from date_trunc('day', now()))::bigint as seed
    ),
    last_recon as (
      select distinct on (pump_id)
        pump_id, abs(variance_pct) as variance_pct, date as last_at
      from reconciliation_records
      order by pump_id, date desc
    )
    select p.id, p.bpc_code, p.name, p.district, p.upazila,
           lr.variance_pct as last_variance,
           lr.last_at      as last_recon_at,
           extract(day from now() - coalesce(lr.last_at, now() - interval '60 days'))::int as days_since_recon,
           p.compliance_score as compliance
    from pumps p
    left join last_recon lr on lr.pump_id = p.id
    ${districtFilter}
    -- Priority order: high variance first, then long-since-audited, then a deterministic
    -- daily-stable shuffle so two inspectors don't both audit the same pumps if scopes overlap.
    order by
      coalesce(lr.variance_pct, 0) desc,
      coalesce(lr.last_at, now() - interval '365 days') asc,
      ('x' || substr(md5(p.id || (select seed::text from today_seed)), 1, 8))::bit(32)::int desc
    limit 8
  `);
  const todays = ((todaysList as any).rows ?? todaysList) as any[];

  const coveragePct = stats.total_pumps > 0 ? Math.round((Number(stats.recon_today) / Number(stats.total_pumps)) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inspector Console"
        subtitle={
          district
            ? `Today's audit list for ${district} district — submit dipstick + totalizer reading on each pump.`
            : "Today's audit list — submit dipstick + totalizer reading on each pump."
        }
        breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "Inspector" }]}
      />

      {!district && (
        <Card className="border-amber-200 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/30">
          <CardContent className="flex items-start gap-3 text-sm">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <div className="font-medium">No district scope assigned</div>
              <div className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                Showing the top-priority pumps system-wide. Ask admin to set your <span className="font-mono">scope_district</span> for a focused list, or pass <span className="font-mono">?district=Cumilla</span>.
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Today's audit list" value={todays.length} icon={ClipboardList} tone="brand" />
        <KpiCard
          label="Today's coverage"
          value={`${coveragePct}%`}
          hint={`Target ${coverageTargetPct}%/day`}
          icon={MapPin}
          tone={coveragePct >= coverageTargetPct ? "green" : coveragePct >= coverageTargetPct * 0.5 ? "amber" : "red"}
        />
        <KpiCard
          label="Avg variance (30d)"
          value={`${Number(stats.recent_variance ?? 0).toFixed(2)}%`}
          icon={AlertCircle}
          tone={Number(stats.recent_variance) <= flagPct * 0.5 ? "green" : Number(stats.recent_variance) <= flagPct ? "amber" : "red"}
        />
        <KpiCard label="Pumps in scope" value={stats.total_pumps} icon={Camera} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Today's audit list ({todays.length})</CardTitle>
          <CardDescription>
            Sorted by last-known recon variance (highest priority first), then days since last audit.
            Each row's <span className="font-mono">Submit recon</span> button takes you to the pump's reconciliation form.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr>
                <Th>Pump</Th>
                <Th>Upazila</Th>
                <Th>Last variance</Th>
                <Th>Days since recon</Th>
                <Th>Compliance</Th>
                <Th>Priority</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {todays.map((t) => {
                const variance = Number(t.last_variance ?? 0);
                const priority = priorityForVariance(variance, flagPct);
                return (
                  <Tr key={t.id}>
                    <Td>
                      <div className="font-medium">{t.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{t.bpc_code} · {t.district}</div>
                    </Td>
                    <Td className="text-xs">{t.upazila}</Td>
                    <Td>{t.last_variance != null ? `${variance.toFixed(2)}%` : <span className="text-slate-400">—</span>}</Td>
                    <Td className="text-xs">
                      {t.last_recon_at ? `${t.days_since_recon}d` : <span className="text-amber-600">never</span>}
                    </Td>
                    <Td>
                      <Badge tone={t.compliance > 90 ? "green" : t.compliance > 70 ? "amber" : "red"}>
                        {t.compliance}
                      </Badge>
                    </Td>
                    <Td>
                      <Badge tone={priority === "high" ? "red" : priority === "med" ? "amber" : "green"}>
                        {priority}
                      </Badge>
                    </Td>
                    <Td>
                      <Link href="/pump/recon">
                        <Button size="sm">Submit recon</Button>
                      </Link>
                    </Td>
                  </Tr>
                );
              })}
              {todays.length === 0 && (
                <Tr><Td colSpan={7} className="text-center text-xs text-slate-500">No pumps in scope.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

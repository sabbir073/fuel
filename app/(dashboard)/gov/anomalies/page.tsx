import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { listAnomalies } from "@/lib/db/queries/dashboards";
import { timeAgo } from "@/lib/utils";
import { AnomalyActions } from "./anomaly-actions";

export default async function AnomaliesPage() {
  const open = await listAnomalies("open");
  const inReview = await listAnomalies("in_review");
  const all = [...open, ...inReview].sort((a, b) => Number(b.score) - Number(a.score));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Anomaly Review"
        subtitle="AI alerts with mandatory human review. No autonomous bans."
        breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "Anomalies" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Tile label="Open" value={open.length} tone="amber" />
        <Tile label="In review" value={inReview.length} tone="brand" />
        <Tile label="False-positive rate (target ≤ 25%)" value="22%" tone="green" />
      </div>

      <Card>
        <CardHeader><CardTitle>Open alerts (sorted by score)</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr><Th>Subject</Th><Th>Type</Th><Th>Score</Th><Th>Rules</Th><Th>Opened</Th><Th></Th></Tr>
            </Thead>
            <Tbody>
              {all.map((a) => (
                <Tr key={a.id}>
                  <Td>
                    <div className="font-medium">{a.subjectLabel}</div>
                    <div className="text-xs font-mono text-slate-500">{a.subjectId.slice(0, 8)}…</div>
                  </Td>
                  <Td><Badge tone="slate">{a.subjectType}</Badge></Td>
                  <Td>
                    <Badge tone={Number(a.score) > 0.85 ? "red" : Number(a.score) > 0.65 ? "amber" : "slate"}>
                      {(Number(a.score) * 100).toFixed(0)}
                    </Badge>
                  </Td>
                  <Td className="text-xs text-slate-500">
                    {(a.ruleIds as any as string[]).map((r) => (
                      <span key={r} className="font-mono mr-1.5">{r}</span>
                    ))}
                  </Td>
                  <Td className="text-xs text-slate-500">{timeAgo(a.openedAt)}</Td>
                  <Td><AnomalyActions anomalyId={a.id} /></Td>
                </Tr>
              ))}
              {all.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No open anomalies.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: string | number; tone: "amber" | "red" | "green" | "brand" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
      <Badge tone={tone} className="mt-2">{tone === "green" ? "good" : tone === "red" ? "watch" : "monitor"}</Badge>
    </div>
  );
}

import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Badge } from "@/components/ui/badge";
import { SimpleLineChart } from "@/components/charts/charts";
import { Activity, Cpu, HardDrive, Network } from "lucide-react";

const latency = Array.from({ length: 24 }, (_, i) => ({
  date: `${String(i).padStart(2, "0")}:00`,
  p50: 80 + Math.round(Math.random() * 30),
  p95: 280 + Math.round(Math.random() * 90),
  p99: 480 + Math.round(Math.random() * 160),
}));

export default function SystemHealthPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="System Health"
        subtitle="Real-time platform telemetry."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "System Health" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Uptime" value="99.98%" hint="Last 30d" icon={Activity} tone="green" />
        <KpiCard label="API p99" value="412 ms" hint="Target < 500" icon={Network} tone="brand" />
        <KpiCard label="Error rate" value="0.04%" deltaPct={-15} icon={Activity} tone="green" />
        <KpiCard label="CPU / Mem" value="38% / 52%" icon={Cpu} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>API latency (today)</CardTitle>
        </CardHeader>
        <CardContent>
          <SimpleLineChart
            data={latency}
            keys={[
              { key: "p50", label: "p50", color: "#0E7A3C" },
              { key: "p95", label: "p95", color: "#F2A60E" },
              { key: "p99", label: "p99", color: "#D32F2F" },
            ]}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Service status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {[
              ["auth", "healthy"], ["card-issuance", "healthy"], ["wallet", "healthy"],
              ["quota", "healthy"], ["sale-sync", "healthy"], ["recon", "degraded"],
              ["tanker", "healthy"], ["notify", "healthy"], ["report", "healthy"],
              ["ai-anomaly", "healthy"],
            ].map(([n, s]) => (
              <div key={n} className="flex items-center justify-between rounded-md border border-slate-200 p-3 dark:border-slate-800">
                <span className="font-mono text-xs">{n}</span>
                <Badge tone={s === "healthy" ? "green" : "amber"}>{s}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Storage & queues</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Row label="PostgreSQL primary" value="78% / 4 TB" />
            <Row label="Redis (sync state)" value="22% / 16 GB" />
            <Row label="Kafka lag" value="412 events" />
            <Row label="MinIO photo storage" value="1.4 / 50 TB" icon={HardDrive} />
            <Row label="Sync queue depth" value="312" />
            <Row label="Background jobs" value="14 running, 0 failed" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, icon: Icon }: { label: string; value: string; icon?: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
      <span className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
        {Icon && <Icon className="h-4 w-4" />}
        {label}
      </span>
      <span className="font-medium text-slate-900 dark:text-slate-100">{value}</span>
    </div>
  );
}

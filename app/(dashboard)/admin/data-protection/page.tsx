import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShieldCheck, FileText, KeyRound, Eye } from "lucide-react";
import { KpiCard } from "@/components/dashboard/kpi";

export default function DataProtectionPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Protection"
        subtitle="DPA 2023 compliance, DPIA tracking, data-subject requests, and break-glass access."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Data Protection" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="DPIA status" value="Current" hint="Reviewed Mar 2026" icon={ShieldCheck} tone="green" />
        <KpiCard label="Active consents" value="49.2M" icon={FileText} tone="brand" />
        <KpiCard label="Open subject requests" value={7} hint="SLA: 30 days" icon={Eye} tone="amber" />
        <KpiCard label="Break-glass active" value="0" icon={KeyRound} tone="green" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Subject requests queue</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm">
              {[
                ["Right to access", "u-9988 (Karim …)", "2 days ago", "in_progress"],
                ["Right to rectification", "u-7741 (Salma …)", "5 days ago", "in_progress"],
                ["Right to erasure", "u-3322 (closed account)", "8 days ago", "in_progress"],
              ].map(([t, who, when, status], i) => (
                <li key={i} className="rounded-md border border-slate-200 p-3 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{t}</span>
                    <Badge tone="amber">{String(status).replace("_", " ")}</Badge>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {who} · opened {when}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Retention policy enforcement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Sale records" value="7 years (NBR)" />
            <Row label="Photo evidence" value="5 years" />
            <Row label="Audit logs" value="10 years" />
            <Row label="Anomaly alerts" value="5 years" />
            <Row label="Wallet events" value="7 years" />
            <Row label="Identity records" value="active + 1 year" />
            <Button variant="outline" className="mt-3">Review and run retention sweep</Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Privileged access (break-glass)</CardTitle>
        </CardHeader>
        <CardContent className="text-sm">
          <p className="text-slate-500 dark:text-slate-400">
            Emergency raw-NID access by DPO with auto-revoke. All reads are signed and audit-logged.
          </p>
          <Button variant="outline" className="mt-3">Request break-glass access</Button>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
      <span className="text-slate-600 dark:text-slate-400">{label}</span>
      <span className="font-medium text-slate-900 dark:text-slate-100">{value}</span>
    </div>
  );
}

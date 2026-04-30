import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sprout } from "lucide-react";
import { listAllPurposes, countAllPurposes, purposeStatusCounts } from "@/lib/db/queries/dashboards";
import { ApprovalManager } from "./approval-manager";

type Status = "pending" | "approved" | "rejected" | "expired";

const TAB_ORDER: Status[] = ["pending", "approved", "rejected", "expired"];

const TONE: Record<string, "amber" | "green" | "red" | "slate"> = {
  pending: "amber",
  approved: "green",
  rejected: "red",
  expired: "slate",
};

export default async function AdminApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string; per?: string }>;
}) {
  const sp = await searchParams;
  const status: Status = TAB_ORDER.includes(sp.status as Status) ? (sp.status as Status) : "pending";
  const q = sp.q?.trim() || undefined;
  const perPage = Math.min(100, Math.max(10, parseInt(sp.per ?? "25", 10) || 25));
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const offset = (page - 1) * perPage;

  const [items, total, statusCounts] = await Promise.all([
    listAllPurposes({ status, q, limit: perPage, offset }),
    countAllPurposes({ status, q }),
    purposeStatusCounts(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const fromRow = total === 0 ? 0 : offset + 1;
  const toRow = Math.min(offset + items.length, total);

  function tabHref(s: Status) {
    const params = new URLSearchParams();
    if (s !== "pending") params.set("status", s);
    if (q) params.set("q", q);
    const qs = params.toString();
    return qs ? `/admin/approvals?${qs}` : "/admin/approvals";
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purpose approvals"
        subtitle="Review and decide non-vehicle fuel applications. Same authority as UAO/UFO officers — every decision is signed and audit-logged."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Approvals" }]}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {TAB_ORDER.map((s) => (
          <Link
            key={s}
            href={tabHref(s)}
            className={`rounded-md border px-3 py-2.5 transition-colors ${
              status === s
                ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30"
                : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{s}</span>
              <Badge tone={TONE[s]}>{statusCounts[s] ?? 0}</Badge>
            </div>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sprout className="h-4 w-4" />
                {status.charAt(0).toUpperCase() + status.slice(1)} applications ({total})
              </CardTitle>
              <CardDescription>
                {total === 0 ? "Nothing to show in this bucket." :
                  `Showing ${fromRow.toLocaleString()}–${toRow.toLocaleString()} of ${total.toLocaleString()}.`}
              </CardDescription>
            </div>
            <form method="GET" className="flex items-center gap-2">
              <input type="hidden" name="status" value={status} />
              <input
                name="q"
                defaultValue={sp.q ?? ""}
                placeholder="Search applicant…"
                className="h-9 w-56 rounded-md border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="h-9 rounded-md bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600"
              >
                Search
              </button>
            </form>
          </div>
        </CardHeader>
        <CardContent>
          <ApprovalManager
            items={items.map((p) => ({
              id: p.id,
              userId: p.user_id,
              userName: p.user_name ?? "(no name)",
              userEmail: p.user_email,
              userPhone: p.user_phone,
              nidLast4: p.nid_last4,
              addressDistrict: p.address_district,
              addressUpazila: p.address_upazila,
              kind: p.kind,
              status: p.status,
              allowanceL: p.allowance_l,
              refDocUrl: p.ref_doc_url,
              rejectionReason: p.rejection_reason,
              createdAt: p.created_at,
              approvedAt: p.approved_at,
              validFrom: p.valid_from,
              validTo: p.valid_to,
              approverName: p.approver_name,
            }))}
            currentStatus={status}
            page={page}
            perPage={perPage}
            totalPages={totalPages}
            totalCount={total}
            fromRow={fromRow}
            toRow={toRow}
            qs={sp}
          />
        </CardContent>
      </Card>
    </div>
  );
}

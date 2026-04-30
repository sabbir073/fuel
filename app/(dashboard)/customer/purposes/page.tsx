import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { listPurposes } from "@/lib/db/queries/customers";
import { getRegistrationConfig } from "@/lib/db/queries/dashboards";
import { resolveQuotaForUser } from "@/lib/db/queries/quota";
import { timeAgo } from "@/lib/utils";
import { PurposesManager } from "./purposes-manager";

export default async function PurposesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [list, config, quota] = await Promise.all([
    listPurposes(session.user.id),
    getRegistrationConfig(),
    resolveQuotaForUser(session.user.id).catch(() => null),
  ]);

  // What share of the resolver came from approved purposes?
  const approvedTotal =
    quota?.source.kind === "computed"
      ? quota.source.purposes.reduce((a, p) => a + p.allowanceL, 0)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Non-vehicle Purposes"
        subtitle="Apply for fuel against farming, fishing, generator, or kerosene cooking. Each application is reviewed by your local UAO (agriculture) or UFO (fisheries) officer — once approved, the allowance activates on your card."
        breadcrumbs={[{ label: "Customer", href: "/customer" }, { label: "Purposes" }]}
      />

      <Card>
        <CardHeader>
          <CardTitle>Approved purpose allowance</CardTitle>
          <CardDescription>
            {quota?.source.kind === "user_override"
              ? "An admin has set a fixed quota for you, so purpose allowances are paused."
              : "Sum of every approved + currently-valid purpose. This adds to any vehicle allowance you have."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-semibold text-emerald-700 dark:text-emerald-300">
            {approvedTotal} <span className="text-base font-normal text-slate-500">L / month</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My applications ({list.length})</CardTitle>
          <CardDescription>Pending applications won't add to your quota until an officer approves.</CardDescription>
        </CardHeader>
        <CardContent>
          <PurposesManager
            purposes={list.map((p) => ({
              id: p.id,
              kind: p.kind,
              status: p.status,
              allowanceL: p.allowanceL,
              refDocUrl: p.refDocUrl,
              rejectionReason: p.rejectionReason,
              // Pre-format on the server so timeAgo() doesn't run inside the client component
              // and cause a Date.now() hydration mismatch.
              createdAtLabel: timeAgo(p.createdAt),
              approvedAtLabel: p.approvedAt ? timeAgo(p.approvedAt) : null,
              validFromLabel: p.validFrom ? new Date(p.validFrom).toISOString().slice(0, 10) : null,
              validToLabel: p.validTo ? new Date(p.validTo).toISOString().slice(0, 10) : null,
            }))}
            purposeFormulas={config.purposeFormulas}
          />
        </CardContent>
      </Card>
    </div>
  );
}

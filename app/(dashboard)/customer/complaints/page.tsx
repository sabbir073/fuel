import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, MessageSquareWarning } from "lucide-react";
import { listComplaintsForUser } from "@/lib/db/queries/customers";
import { ComplaintForm } from "./complaint-form";

export default async function ComplaintsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const list = await listComplaintsForUser(session.user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Complaints"
        subtitle="Report under-dispensing, pump misconduct, or any anomaly. Resolution within 7 days."
        breadcrumbs={[{ label: "Customer", href: "/customer" }, { label: "Complaints" }]}
      />

      <Card>
        <CardHeader><CardTitle>My complaints</CardTitle></CardHeader>
        <CardContent>
          {list.length === 0 && <div className="py-3 text-sm text-slate-500">No complaints filed.</div>}
          <ul className="space-y-2">
            {list.map((c) => (
              <li key={c.id} className="flex items-center justify-between rounded-md border border-slate-200 px-4 py-3 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <MessageSquareWarning className="h-5 w-5 text-amber-500" />
                  <div>
                    <div className="font-medium">{c.kind}</div>
                    <div className="text-xs text-slate-500">{new Date(c.createdAt).toLocaleString()}</div>
                  </div>
                </div>
                <Badge tone={c.status === "resolved" ? "green" : c.status === "in_progress" ? "amber" : "slate"}>{c.status.replace("_", " ")}</Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <ComplaintForm />
    </div>
  );
}

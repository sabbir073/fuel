import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { sql } from "drizzle-orm";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { KpiCard } from "@/components/dashboard/kpi";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Building2, ClipboardCheck, Sprout, Fish } from "lucide-react";
import { getOfficerScope } from "@/lib/db/queries/dashboards";

export const dynamic = "force-dynamic";

export default async function UpazilaDashboard({
  searchParams,
}: {
  searchParams: Promise<{ upazila?: string; district?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const sp = await searchParams;

  const officerScope = await getOfficerScope(session.user.id);
  const upazila = sp.upazila ?? officerScope.upazila;
  const district = sp.district ?? officerScope.district;

  if (!upazila) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Upazila Dashboard"
          subtitle="No upazila scope assigned to your account."
          breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "Upazila" }]}
        />
        <Card>
          <CardContent className="text-sm text-slate-500">
            Your role doesn't have an upazila scope set. Ask admin to assign you an upazila, or
            open this page with <span className="font-mono">?upazila=Cumilla Sadar&district=Cumilla</span> to view a specific one.
          </CardContent>
        </Card>
      </div>
    );
  }

  // Real DB queries scoped to this upazila — no hardcoded values.
  const [counts, pendingApps, pumpsList] = await Promise.all([
    db.execute<{
      pumps: number;
      farmer_purposes: number;
      fishing_purposes: number;
      kerosene_purposes: number;
      generator_purposes: number;
      pending_in_upazila: number;
    }>(sql`
      select
        (select count(*)::int from pumps where upazila = ${upazila})                                                                              as pumps,
        (select count(*)::int from purposes p
           join users u on u.id = p.user_id
           where p.kind = 'irrigation'        and p.status = 'approved' and u.address_upazila = ${upazila})                                       as farmer_purposes,
        (select count(*)::int from purposes p
           join users u on u.id = p.user_id
           where p.kind = 'fishing'           and p.status = 'approved' and u.address_upazila = ${upazila})                                       as fishing_purposes,
        (select count(*)::int from purposes p
           join users u on u.id = p.user_id
           where p.kind = 'household_cooking' and p.status = 'approved' and u.address_upazila = ${upazila})                                       as kerosene_purposes,
        (select count(*)::int from purposes p
           join users u on u.id = p.user_id
           where p.kind = 'generator'         and p.status = 'approved' and u.address_upazila = ${upazila})                                       as generator_purposes,
        (select count(*)::int from purposes p
           join users u on u.id = p.user_id
           where p.status = 'pending'         and u.address_upazila = ${upazila})                                                                 as pending_in_upazila
    `),
    // Pending applications scoped to this upazila
    db.execute<{
      id: string; kind: string; allowance_l: number; ref_doc_url: string | null;
      created_at: Date; user_name: string | null; user_phone: string | null;
    }>(sql`
      select p.id, p.kind::text, p.allowance_l, p.ref_doc_url, p.created_at,
             u.name as user_name, u.phone as user_phone
      from purposes p
      join users u on u.id = p.user_id
      where p.status = 'pending' and u.address_upazila = ${upazila}
      order by p.created_at desc
      limit 100
    `),
    db.execute<{
      id: string; bpc_code: string; name: string; status: string; compliance_score: number;
      sales_today_l: number;
    }>(sql`
      select p.id, p.bpc_code, p.name, p.status::text, p.compliance_score,
             coalesce((select sum(s.litres) from sales s
                       where s.pump_id = p.id and s.dispensed_at >= date_trunc('day', now())), 0)::int as sales_today_l
      from pumps p
      where p.upazila = ${upazila}
      order by p.name
    `),
  ]);

  const c = ((counts as any).rows ?? counts)[0] ?? {};
  const pendings = ((pendingApps as any).rows ?? pendingApps) as any[];
  const pumpsRows = ((pumpsList as any).rows ?? pumpsList) as any[];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Upazila: ${upazila}`}
        subtitle={`${district ?? "—"} district · UNO / UAO / UFO consolidated view.`}
        breadcrumbs={[{ label: "Government", href: "/gov/national" }, { label: "Upazila" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <KpiCard label="Pumps" value={Number(c.pumps ?? 0)} icon={Building2} tone="brand" />
        <KpiCard label="Pending approvals" value={Number(c.pending_in_upazila ?? 0)} icon={ClipboardCheck} tone="amber" />
        <KpiCard label="Approved irrigation" value={Number(c.farmer_purposes ?? 0)} icon={Sprout} />
        <KpiCard label="Approved fishing" value={Number(c.fishing_purposes ?? 0)} icon={Fish} />
      </div>

      <Card>
        <CardHeader><CardTitle>Pending applications ({pendings.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>Applicant</Th><Th>Phone</Th><Th>Kind</Th><Th>Allowance</Th><Th>Doc ref</Th><Th>Submitted</Th></Tr></Thead>
            <Tbody>
              {pendings.map((p) => (
                <Tr key={p.id}>
                  <Td className="font-medium">{p.user_name ?? "—"}</Td>
                  <Td className="text-xs">{p.user_phone ?? "—"}</Td>
                  <Td className="capitalize">{p.kind.replace("_", " ")}</Td>
                  <Td>{p.allowance_l} L/mo</Td>
                  <Td className="font-mono text-xs max-w-xs truncate">{p.ref_doc_url ?? "—"}</Td>
                  <Td className="text-xs text-slate-500">{new Date(p.created_at).toLocaleDateString()}</Td>
                </Tr>
              ))}
              {pendings.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No pending applications in this upazila.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Pumps in {upazila} ({pumpsRows.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>Pump</Th><Th>BPC code</Th><Th>Sales today (L)</Th><Th>Compliance</Th><Th>Status</Th></Tr></Thead>
            <Tbody>
              {pumpsRows.map((p) => (
                <Tr key={p.id}>
                  <Td className="font-medium">{p.name}</Td>
                  <Td className="font-mono text-xs">{p.bpc_code}</Td>
                  <Td>{Number(p.sales_today_l).toLocaleString()}</Td>
                  <Td>{p.compliance_score}</Td>
                  <Td>{p.status}</Td>
                </Tr>
              ))}
              {pumpsRows.length === 0 && (
                <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No pumps in this upazila.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

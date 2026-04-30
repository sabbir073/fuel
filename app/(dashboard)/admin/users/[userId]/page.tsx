import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader, Avatar } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  getUserDetail, listAllRoles, listAllPumps, listDepots,
  listWalletEventsForUserId, countWalletEventsForUserId, summarizeWalletEvents,
} from "@/lib/db/queries/dashboards";
import { getWallet } from "@/lib/db/queries/customers";
import { resolveQuotaForUser } from "@/lib/db/queries/quota";
import { ROLE_LABEL } from "@/lib/auth/rbac";
import type { RoleCode } from "@/lib/types";
import { UserDetailActions } from "./user-detail-actions";
import { AssignmentsList } from "./assignments-list";
import { QuotaOverrideCard } from "./quota-override-card";
import { UserWalletLedger } from "./user-wallet-ledger";

export default async function UserDetailPage({
  params, searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ page?: string; per?: string }>;
}) {
  const { userId } = await params;
  const sp = await searchParams;
  const perPage = Math.min(100, Math.max(10, parseInt(sp.per ?? "20", 10) || 20));
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const offset = (page - 1) * perPage;

  const [detail, allRoles, pumps, depots, resolvedQuota, wallet, walletEvents, totalEvents, walletSummary] = await Promise.all([
    getUserDetail(userId),
    listAllRoles(),
    listAllPumps(),
    listDepots(),
    resolveQuotaForUser(userId).catch(() => null),
    getWallet(userId),
    listWalletEventsForUserId(userId, perPage, offset),
    countWalletEventsForUserId(userId),
    summarizeWalletEvents({ userId }),
  ]);

  if (!detail) notFound();
  const { user, assignments } = detail;

  const roleOptions = allRoles
    .filter((r) => !r.archivedAt)
    .map((r) => ({ id: r.id, code: r.code, name: r.name, scopeType: r.scopeType }));
  const pumpOptions = pumps.map((p) => ({ id: p.id, label: `${p.name} (${p.bpcCode})` }));
  const depotOptions = depots.map((d) => ({ id: d.id, label: `${d.name} (${d.bpcCode})` }));

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.name ?? "(no name)"}
        subtitle={user.email ?? user.phone ?? "User profile and role assignments"}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Users", href: "/admin/users" },
          { label: user.name ?? user.email ?? "User" },
        ]}
        actions={
          <Link href="/admin/users"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4" />Back</Button></Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-3">
              <Avatar name={user.name ?? user.email ?? "User"} size={48} />
              <div>
                <div className="font-medium">{user.name ?? "(no name)"}</div>
                <div className="text-xs text-slate-500">
                  <Badge tone={user.status === "active" ? "green" : "slate"}>{user.status}</Badge>
                </div>
              </div>
            </div>
            <Row label="Email" value={user.email ?? "—"} />
            <Row label="Phone" value={user.phone ?? "—"} />
            <Row label="Created" value={new Date(user.createdAt).toLocaleDateString()} />
            <Row label="User ID" value={<span className="text-xs font-mono">{user.id}</span>} />

            <UserDetailActions userId={user.id} status={user.status} />
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Roles & working area</CardTitle>
          </CardHeader>
          <CardContent>
            <AssignmentsList
              userId={user.id}
              assignments={assignments.map((a) => ({
                id: a.id,
                roleCode: a.roleCode,
                roleName: ROLE_LABEL[a.roleCode as RoleCode] ?? a.roleName,
                scopeType: a.scopeType,
                scopeDistrict: a.scopeDistrict,
                scopeUpazila: a.scopeUpazila,
                scopePumpId: a.scopePumpId,
                scopeDepotId: a.scopeDepotId,
                grantedAt: a.grantedAt,
                expiresAt: a.expiresAt,
              }))}
              roles={roleOptions}
              pumps={pumpOptions}
              depots={depotOptions}
            />
          </CardContent>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>Monthly fuel quota</CardTitle>
          </CardHeader>
          <CardContent>
            <QuotaOverrideCard
              userId={user.id}
              currentOverrideL={user.quotaOverrideL ?? null}
              currentOverrideReason={user.quotaOverrideReason ?? null}
              resolved={resolvedQuota}
            />
          </CardContent>
        </Card>

        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>Wallet & transactions</CardTitle>
          </CardHeader>
          <CardContent>
            <UserWalletLedger
              userId={user.id}
              balanceTaka={Number(wallet?.balanceTaka ?? 0)}
              walletExists={!!wallet}
              events={walletEvents.map((e) => ({
                id: e.id,
                createdAt: e.created_at,
                deltaTaka: Number(e.delta_taka),
                kind: e.kind,
                refId: e.ref_id,
                refType: e.ref_type,
              }))}
              summary={walletSummary.map((s) => ({
                kind: s.kind,
                count: Number(s.count),
                totalIn: Number(s.total_in),
                totalOut: Number(s.total_out),
              }))}
              page={page}
              perPage={perPage}
              totalEvents={totalEvents}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-t border-slate-100 pt-2 dark:border-slate-800/60 first:border-0 first:pt-0">
      <span className="text-xs uppercase tracking-wide text-slate-500">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDepotDetail, listEligibleDepotManagers } from "@/lib/db/queries/dashboards";
import { DepotEditCard } from "./depot-edit-card";
import { DepotDetailActions } from "./depot-detail-actions";

export default async function DepotDetailPage({ params }: { params: Promise<{ depotId: string }> }) {
  const { depotId } = await params;
  const [depot, managers] = await Promise.all([
    getDepotDetail(depotId),
    listEligibleDepotManagers(),
  ]);
  if (!depot) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={depot.name}
        subtitle={`${depot.district} · ${depot.bpcCode}`}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Depots", href: "/admin/depots" },
          { label: depot.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/admin/depots"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4" />Back</Button></Link>
            <DepotDetailActions
              depotId={depot.id}
              dispatchCount={depot.dispatchCount}
            />
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader><CardTitle>Overview</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Row label="Name" value={depot.name} />
            <Row label="BPC code" value={<span className="font-mono text-xs">{depot.bpcCode}</span>} />
            <Row label="District" value={depot.district} />
            <Row
              label="Manager"
              value={depot.managerName ? (
                <div>
                  <div>{depot.managerName}</div>
                  <div className="text-xs text-slate-500">{depot.managerEmail}</div>
                </div>
              ) : <span className="text-xs text-slate-400">—</span>}
            />
            <Row
              label="Dispatches"
              value={<Badge tone={depot.dispatchCount > 0 ? "brand" : "slate"}>{depot.dispatchCount}</Badge>}
            />
            <Row
              label="Geo"
              value={depot.geoLat != null && depot.geoLng != null
                ? <span className="font-mono text-xs">{depot.geoLat.toFixed(4)}, {depot.geoLng.toFixed(4)}</span>
                : <span className="text-xs text-slate-400">—</span>}
            />
          </CardContent>
        </Card>

        <div className="md:col-span-2">
          <DepotEditCard
            depot={{
              id: depot.id,
              bpcCode: depot.bpcCode,
              name: depot.name,
              district: depot.district,
              managerUserId: depot.managerUserId,
              geoLat: depot.geoLat,
              geoLng: depot.geoLng,
            }}
            managers={managers}
          />
        </div>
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

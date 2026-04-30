import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Truck, MapPin } from "lucide-react";
import { litres, timeAgo } from "@/lib/utils";
import { listTankersWithLatestGps } from "@/lib/db/queries/dashboards";
import { TankerFleetMapClient } from "@/components/map/tanker-fleet-map-loader";

export const dynamic = "force-dynamic";

export default async function DepotTankersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const list = await listTankersWithLatestGps();
  const onMap = list.filter((t) => t.lat != null && t.lng != null);
  const liveCount = onMap.filter((t) => t.position_source === "live_gps").length;
  const inTransit = list.filter((t) => t.status === "in_transit").length;
  const idle = list.filter((t) => t.status === "idle").length;
  const busy = list.filter((t) => t.status === "loading" || t.status === "discharging").length;

  const mapItems = onMap.map((t) => ({
    id: t.id,
    plate: t.plate,
    capacityL: t.capacity_l,
    gpsDeviceId: t.gps_device_id,
    status: t.status,
    currentAssignmentId: t.current_assignment_id,
    lat: t.lat, lng: t.lng, speed: t.speed, heading: t.heading,
    capturedAt: t.captured_at,
    positionSource: t.position_source,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tankers"
        subtitle="Live fleet status on the Bangladesh map. Off-route excursions and GPS tampering trigger real-time alerts."
        breadcrumbs={[{ label: "Depot", href: "/depot" }, { label: "Tankers" }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <Tile label="Fleet size" value={list.length} icon={Truck} tone="brand" />
        <Tile label="In transit" value={inTransit} icon={MapPin} tone="brand" />
        <Tile label="Idle" value={idle} icon={Truck} tone="green" />
        <Tile label="Loading / discharging" value={busy} icon={Truck} tone="amber" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            Live tanker map ({onMap.length} of {list.length} placed
            {liveCount > 0 && ` · ${liveCount} live GPS`}
            {onMap.length - liveCount > 0 && ` · ${onMap.length - liveCount} estimated`})
          </CardTitle>
          <CardDescription>
            Pan and zoom to inspect any tanker. Hover for plate + status; click for full details (capacity, speed, last ping).
            Tankers without a GPS ping fall back to their assigned depot or pump location and show as estimated.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {mapItems.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-800">
              No tankers placed on the map yet — neither GPS pings nor depot/pump assignments are available.
            </div>
          ) : (
            <TankerFleetMapClient tankers={mapItems} height={520} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fleet ({list.length})</CardTitle>
          <CardDescription>Click a row to open the tanker's admin detail view (admin / depot manager only).</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <Thead>
              <Tr>
                <Th>Plate</Th><Th>Capacity</Th><Th>GPS device</Th>
                <Th>Status</Th><Th>Last ping</Th><Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {list.map((t) => (
                <Tr key={t.id}>
                  <Td className="font-medium">{t.plate}</Td>
                  <Td>{litres(t.capacity_l)}</Td>
                  <Td className="font-mono text-xs">{t.gps_device_id ?? "—"}</Td>
                  <Td>
                    <Badge tone={
                      t.status === "idle" ? "slate"
                      : t.status === "in_transit" ? "blue"
                      : t.status === "loading" ? "amber"
                      : "green"
                    }>
                      {t.status.replace("_", " ")}
                    </Badge>
                  </Td>
                  <Td className="text-xs text-slate-500">
                    {t.captured_at ? (
                      <>
                        {timeAgo(t.captured_at)}
                        {t.lat != null && t.lng != null && (
                          <span className="ml-1 font-mono text-[10px]">
                            ({Number(t.lat).toFixed(2)}, {Number(t.lng).toFixed(2)})
                          </span>
                        )}
                      </>
                    ) : "—"}
                  </Td>
                  <Td>
                    <Link href={`/admin/tankers/${t.id}`}>
                      <Button size="sm" variant="outline">Manage</Button>
                    </Link>
                  </Td>
                </Tr>
              ))}
              {list.length === 0 && (
                <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No tankers.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function Tile({ label, value, icon: Icon, tone }: any) {
  const toneCls: any = {
    brand: "bg-brand-50 text-brand-700",
    green: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
          <div className="mt-2 text-2xl font-semibold">{value}</div>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${toneCls[tone]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

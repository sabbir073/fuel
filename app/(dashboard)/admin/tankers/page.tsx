import Link from "next/link";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Truck, Plus } from "lucide-react";
import { listTankersWithLatestGps } from "@/lib/db/queries/dashboards";
import { TankerFleetMapClient } from "@/components/map/tanker-fleet-map-loader";
import { litres, timeAgo } from "@/lib/utils";

export default async function AdminTankersPage() {
  const list = await listTankersWithLatestGps();
  const onMap = list.filter((t) => t.lat != null && t.lng != null);
  const liveCount = onMap.filter((t) => t.position_source === "live_gps").length;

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
        subtitle="Tanker fleet across all depots — live GPS positions on the map below."
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Tankers" }]}
        actions={
          <Link href="/admin/tankers/new">
            <Button><Plus className="h-4 w-4" /> New tanker</Button>
          </Link>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>
            Fleet map ({onMap.length} of {list.length} placed
            {liveCount > 0 && ` · ${liveCount} live`}
            {onMap.length - liveCount > 0 && ` · ${onMap.length - liveCount} estimated`})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {mapItems.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 px-4 py-12 text-center text-sm text-slate-500 dark:border-slate-800">
              No tankers placed on the map yet — neither GPS pings nor depot/pump assignments are available.
            </div>
          ) : (
            <TankerFleetMapClient tankers={mapItems} height={500} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>All tankers ({list.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr>
              <Th>Plate</Th><Th>Capacity</Th><Th>GPS device</Th><Th>Last ping</Th><Th>Status</Th><Th>Trip</Th><Th></Th>
            </Tr></Thead>
            <Tbody>
              {list.map((t) => (
                <Tr key={t.id}>
                  <Td>
                    <Link href={`/admin/tankers/${t.id}`} className="flex items-center gap-3 hover:opacity-80">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                        <Truck className="h-4 w-4" />
                      </div>
                      <span className="font-medium">{t.plate}</span>
                    </Link>
                  </Td>
                  <Td>{litres(t.capacity_l)}</Td>
                  <Td className="font-mono text-xs">{t.gps_device_id ?? "—"}</Td>
                  <Td className="text-xs text-slate-500">
                    {t.captured_at ? timeAgo(t.captured_at) : "—"}
                  </Td>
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
                    {t.current_assignment_id ? `Trip ${t.current_assignment_id.slice(0, 8)}…` : "—"}
                  </Td>
                  <Td>
                    <Link href={`/admin/tankers/${t.id}`}>
                      <Button size="sm" variant="outline">Manage</Button>
                    </Link>
                  </Td>
                </Tr>
              ))}
              {list.length === 0 && (
                <Tr><Td colSpan={7} className="text-center text-xs text-slate-500">No tankers.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

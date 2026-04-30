import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Truck } from "lucide-react";
import { PageHeader } from "@/components/ui/misc";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { getTankerDetail, listTankerGpsHistory, listTankersWithLatestGps } from "@/lib/db/queries/dashboards";
import { TankerEditCard } from "./tanker-edit-card";
import { TankerDetailActions } from "./tanker-detail-actions";
import { TankerFleetMapClient } from "@/components/map/tanker-fleet-map-loader";
import { litres, timeAgo } from "@/lib/utils";

export default async function TankerDetailPage({ params }: { params: Promise<{ tankerId: string }> }) {
  const { tankerId } = await params;
  const [tanker, history, fleet] = await Promise.all([
    getTankerDetail(tankerId),
    listTankerGpsHistory(tankerId, 100),
    listTankersWithLatestGps(),
  ]);
  if (!tanker) notFound();

  const fleetRow = fleet.find((f) => f.id === tankerId);
  const latest = history[0];
  const mapItems = (fleetRow && fleetRow.lat != null && fleetRow.lng != null) ? [{
    id: tanker.id,
    plate: tanker.plate,
    capacityL: tanker.capacityL,
    gpsDeviceId: tanker.gpsDeviceId,
    status: tanker.status,
    currentAssignmentId: tanker.currentAssignmentId,
    lat: fleetRow.lat, lng: fleetRow.lng,
    speed: fleetRow.speed, heading: fleetRow.heading,
    capturedAt: fleetRow.captured_at,
    positionSource: fleetRow.position_source,
  }] : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={tanker.plate}
        subtitle={`${litres(tanker.capacityL)} capacity · ${tanker.gpsDeviceId ?? "no GPS device"}`}
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Tankers", href: "/admin/tankers" },
          { label: tanker.plate },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link href="/admin/tankers"><Button variant="outline" size="sm"><ArrowLeft className="h-4 w-4" />Back</Button></Link>
            <TankerDetailActions
              tankerId={tanker.id}
              dispatchCount={tanker.dispatchCount}
              onTrip={tanker.currentAssignmentId != null}
            />
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Overview</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                <Truck className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold">{tanker.plate}</div>
                <Badge tone={
                  tanker.status === "idle" ? "slate"
                  : tanker.status === "in_transit" ? "blue"
                  : tanker.status === "loading" ? "amber"
                  : "green"
                }>
                  {tanker.status.replace("_", " ")}
                </Badge>
              </div>
            </div>
            <Row label="Capacity" value={`${litres(tanker.capacityL)}`} />
            <Row label="GPS device" value={<span className="font-mono text-xs">{tanker.gpsDeviceId ?? "—"}</span>} />
            <Row
              label="Current trip"
              value={tanker.currentAssignmentId
                ? <span className="font-mono text-xs">{tanker.currentAssignmentId.slice(0, 8)}…</span>
                : <span className="text-xs text-slate-400">—</span>}
            />
            <Row label="Dispatches" value={<Badge tone={tanker.dispatchCount > 0 ? "brand" : "slate"}>{tanker.dispatchCount}</Badge>} />
            <Row
              label="Last ping"
              value={latest
                ? <span className="text-xs">{timeAgo(latest.captured_at)}</span>
                : <span className="text-xs text-slate-400">—</span>}
            />
          </CardContent>
        </Card>

        <div className="md:col-span-2">
          <TankerEditCard
            tanker={{
              id: tanker.id,
              plate: tanker.plate,
              capacityL: tanker.capacityL,
              gpsDeviceId: tanker.gpsDeviceId,
              status: tanker.status as any,
            }}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Live position</CardTitle>
        </CardHeader>
        <CardContent>
          {mapItems.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-800">
              No position available for this tanker yet.
            </div>
          ) : (
            <TankerFleetMapClient tankers={mapItems} height={420} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent GPS pings ({history.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <Thead><Tr><Th>When</Th><Th>Lat</Th><Th>Lng</Th><Th>Speed</Th><Th>Heading</Th></Tr></Thead>
            <Tbody>
              {history.map((p, i) => (
                <Tr key={i}>
                  <Td className="text-xs">{timeAgo(p.captured_at)}</Td>
                  <Td className="font-mono text-xs">{p.lat.toFixed(4)}</Td>
                  <Td className="font-mono text-xs">{p.lng.toFixed(4)}</Td>
                  <Td className="text-xs">{p.speed != null ? `${Number(p.speed).toFixed(0)} km/h` : "—"}</Td>
                  <Td className="text-xs">{p.heading != null ? `${Number(p.heading).toFixed(0)}°` : "—"}</Td>
                </Tr>
              ))}
              {history.length === 0 && (
                <Tr><Td colSpan={5} className="text-center text-xs text-slate-500">No GPS history.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </CardContent>
      </Card>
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

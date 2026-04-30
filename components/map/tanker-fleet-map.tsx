"use client";

import * as React from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, Tooltip, ZoomControl } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export type TankerMapItem = {
  id: string;
  plate: string;
  capacityL: number;
  gpsDeviceId: string | null;
  status: string;
  currentAssignmentId: string | null;
  lat: number | null;
  lng: number | null;
  speed: number | null;
  heading: number | null;
  capturedAt: Date | string | null;
  /** "live_gps" | "pump" | "depot" | "placeholder" | "unknown" */
  positionSource?: string;
};

const STATUS_COLOR: Record<string, string> = {
  idle: "#64748b",         // slate-500
  loading: "#f59e0b",      // amber-500
  in_transit: "#0ea5e9",   // sky-500
  discharging: "#10b981",  // emerald-500
};

/** Bangladesh bounding box — roughly. */
const BD_BOUNDS: [[number, number], [number, number]] = [
  [20.5, 88.0],   // SW
  [26.7, 92.7],   // NE
];
const BD_CENTER: [number, number] = [23.685, 90.3563]; // Dhaka

export function TankerFleetMap({ tankers, height = 480 }: { tankers: TankerMapItem[]; height?: number }) {
  const withGps = tankers.filter((t) => t.lat != null && t.lng != null);

  return (
    <div
      className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800"
      style={{ height }}
    >
      <MapContainer
        center={BD_CENTER}
        zoom={7}
        minZoom={6}
        maxBounds={BD_BOUNDS}
        maxBoundsViscosity={0.7}
        zoomControl={false}
        scrollWheelZoom
        style={{ width: "100%", height: "100%" }}
      >
        <ZoomControl position="topright" />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {withGps.map((t) => {
          const color = STATUS_COLOR[t.status] ?? "#64748b";
          const isLive = t.positionSource === "live_gps";
          return (
            <CircleMarker
              key={t.id}
              center={[t.lat as number, t.lng as number]}
              radius={9}
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: color,
                fillOpacity: isLive ? 0.95 : 0.55,
                dashArray: isLive ? undefined : "3 3",
              }}
            >
              <Tooltip direction="top" offset={[0, -8]} opacity={1} sticky>
                <div className="font-medium">{t.plate}</div>
                <div className="text-xs capitalize">{t.status.replace("_", " ")}</div>
                {!isLive && (
                  <div className="text-[10px] italic text-slate-500">estimated · {labelFor(t.positionSource)}</div>
                )}
              </Tooltip>
              <Popup>
                <TankerPopup t={t} color={color} />
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {/* Legend overlay */}
      <div className="pointer-events-none relative -mt-20 mr-3 flex justify-end">
        <div className="pointer-events-auto rounded-md border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-sm backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/95">
          <div className="mb-1 font-semibold text-slate-600 dark:text-slate-300">Status</div>
          <div className="mb-2 flex flex-wrap gap-3">
            {Object.entries(STATUS_COLOR).map(([k, c]) => (
              <span key={k} className="flex items-center gap-1.5 capitalize">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c }} />
                {k.replace("_", " ")}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-1.5 dark:border-slate-700">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-slate-700" /> live GPS
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full border border-dashed border-slate-700" /> estimated
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function labelFor(src: string | undefined) {
  switch (src) {
    case "pump": return "at destination pump";
    case "depot": return "at home depot";
    case "placeholder": return "unknown — placeholder";
    default: return "no GPS";
  }
}

function TankerPopup({ t, color }: { t: TankerMapItem; color: string }) {
  const ts = t.capturedAt ? new Date(t.capturedAt) : null;
  return (
    <div className="min-w-44 text-xs">
      <div className="mb-2 flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-sm font-semibold">{t.plate}</span>
      </div>
      <Row label="Status" value={<span className="capitalize">{t.status.replace("_", " ")}</span>} />
      <Row label="Capacity" value={`${t.capacityL.toLocaleString()} L`} />
      <Row label="GPS device" value={t.gpsDeviceId ?? "—"} />
      <Row
        label="Speed"
        value={t.speed != null ? `${Number(t.speed).toFixed(0)} km/h` : "—"}
      />
      <Row
        label="Position"
        value={`${(t.lat as number).toFixed(4)}, ${(t.lng as number).toFixed(4)}`}
      />
      <Row
        label="Source"
        value={t.positionSource === "live_gps"
          ? <span className="font-medium text-emerald-700">live GPS</span>
          : <span className="italic text-slate-500">{labelFor(t.positionSource)}</span>}
      />
      <Row label="Last ping" value={ts ? ts.toLocaleString() : "—"} />
      <a
        href={`/admin/tankers/${t.id}`}
        className="mt-2 inline-block text-[11px] font-medium text-emerald-700 underline hover:text-emerald-800"
      >
        Open tanker →
      </a>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-0.5">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium text-slate-800 dark:text-slate-200">{value}</span>
    </div>
  );
}

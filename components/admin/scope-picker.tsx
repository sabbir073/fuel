"use client";

import * as React from "react";
import { Input, Label, Select } from "@/components/ui/input";

export type Scope = {
  district?: string | null;
  upazila?: string | null;
  pumpId?: string | null;
  depotId?: string | null;
};

type EntityOpt = { id: string; label: string };

/** Scope picker — fields visible depend on the role's `scope_type`. */
export function ScopePicker({
  scopeType, value, onChange, pumps, depots,
}: {
  scopeType: string;
  value: Scope;
  onChange: (s: Scope) => void;
  pumps?: EntityOpt[];
  depots?: EntityOpt[];
}) {
  const setField = (k: keyof Scope, v: string | null) => onChange({ ...value, [k]: v });

  if (scopeType === "national" || scopeType === "regional") {
    return (
      <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40">
        This role operates at <span className="font-medium">{scopeType}</span> level — no working area picker needed.
      </div>
    );
  }

  if (scopeType === "district") {
    return (
      <div>
        <Label>District</Label>
        <Input
          value={value.district ?? ""}
          onChange={(e) => setField("district", e.target.value || null)}
          placeholder="Cumilla"
        />
        <div className="mt-1 text-xs text-slate-500">e.g. Dhaka, Chattogram, Cumilla, Khulna, Mymensingh</div>
      </div>
    );
  }

  if (scopeType === "upazila") {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label>District</Label>
          <Input
            value={value.district ?? ""}
            onChange={(e) => setField("district", e.target.value || null)}
            placeholder="Cumilla"
          />
        </div>
        <div>
          <Label>Upazila</Label>
          <Input
            value={value.upazila ?? ""}
            onChange={(e) => setField("upazila", e.target.value || null)}
            placeholder="Cumilla Sadar"
          />
        </div>
      </div>
    );
  }

  if (scopeType === "pump") {
    return (
      <div>
        <Label>Pump</Label>
        <Select
          value={value.pumpId ?? ""}
          onChange={(e) => setField("pumpId", e.target.value || null)}
        >
          <option value="">— Select a pump —</option>
          {(pumps ?? []).map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </Select>
      </div>
    );
  }

  if (scopeType === "depot") {
    return (
      <div>
        <Label>Depot</Label>
        <Select
          value={value.depotId ?? ""}
          onChange={(e) => setField("depotId", e.target.value || null)}
        >
          <option value="">— Select a depot —</option>
          {(depots ?? []).map((d) => (
            <option key={d.id} value={d.id}>{d.label}</option>
          ))}
        </Select>
      </div>
    );
  }

  // entity / unknown
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40">
      This role uses an entity-level scope; choose the specific entity from the corresponding admin page.
    </div>
  );
}

export function ScopeSummary({ scope }: { scope: Scope }) {
  const parts: string[] = [];
  if (scope.district) parts.push(`District: ${scope.district}`);
  if (scope.upazila) parts.push(`Upazila: ${scope.upazila}`);
  if (scope.pumpId) parts.push(`Pump: ${scope.pumpId.slice(0, 8)}…`);
  if (scope.depotId) parts.push(`Depot: ${scope.depotId.slice(0, 8)}…`);
  if (parts.length === 0) return <span className="text-slate-400">—</span>;
  return <span className="text-slate-600 dark:text-slate-300">{parts.join(" · ")}</span>;
}

"use client";

import * as React from "react";
import { useTransition } from "react";
import { Save, History, Calendar, ShieldCheck, Plus, Trash2 } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateSystemConfig } from "@/lib/db/mutations";
import { toast } from "sonner";

export function PricingForm({ config }: { config: Record<string, any> }) {
  const [cfg, setCfg] = React.useState<Record<string, any>>(config);
  const [reason, setReason] = React.useState("");
  const [pending, start] = useTransition();

  function patch(k: string, v: any) {
    setCfg((c) => ({ ...c, [k]: v }));
  }

  function patchVehicleAllowance(type: string, litres: number) {
    setCfg((c) => ({
      ...c,
      vehicleAllowances: { ...(c.vehicleAllowances ?? {}), [type]: litres },
    }));
  }
  function removeVehicleAllowance(type: string) {
    setCfg((c) => {
      const next = { ...(c.vehicleAllowances ?? {}) };
      delete next[type];
      return { ...c, vehicleAllowances: next };
    });
  }
  function addVehicleAllowance(type: string, litres: number) {
    if (!type.trim()) return;
    patchVehicleAllowance(type.trim(), litres);
  }

  function patchPurposeFormula(kind: string, formula: string) {
    setCfg((c) => ({
      ...c,
      purposeFormulas: { ...(c.purposeFormulas ?? {}), [kind]: formula },
    }));
  }
  function removePurposeFormula(kind: string) {
    setCfg((c) => {
      const next = { ...(c.purposeFormulas ?? {}) };
      delete next[kind];
      return { ...c, purposeFormulas: next };
    });
  }

  function save() {
    if (!reason.trim() || reason.trim().length < 5) {
      toast.error("Provide a reason (≥ 5 chars) for this change");
      return;
    }
    const diff: Record<string, unknown> = {};
    for (const k of Object.keys(cfg)) {
      if (k === "updatedAt" || k === "updatedBy" || k === "id") continue;
      if (JSON.stringify(cfg[k]) !== JSON.stringify(config[k])) {
        diff[k] = cfg[k];
      }
    }
    if (Object.keys(diff).length === 0) {
      toast.message("No changes to save.");
      return;
    }
    start(async () => {
      try {
        await updateSystemConfig(diff, reason);
        toast.success("Saved. Effective on next tablet sync.");
        setReason("");
      } catch (e: any) {
        toast.error(e?.message ?? "Save failed");
      }
    });
  }

  return (
    <>
      <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
        <ShieldCheck className="mr-2 inline h-4 w-4" />
        Saving any change requires gov.bd SSO + a written reason — recorded in the signed audit log.
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Per-refuel fee</CardTitle>
            <CardDescription>Charged to customer wallet at every sale</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Fee amount (BDT)</Label>
              <Input type="number" step="0.01"
                value={cfg.perRefuelFeeBdt}
                onChange={(e) => patch("perRefuelFeeBdt", parseFloat(e.target.value || "0"))}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Card prices</CardTitle>
            <CardDescription>One-time + replacement fees</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <Field label="Printed plastic" v={cfg.printedCardPrice} setV={(v) => patch("printedCardPrice", v)} />
            <Field label="NFC card (first)" v={cfg.nfcCardPrice} setV={(v) => patch("nfcCardPrice", v)} />
            <Field label="NFC replacement (1st)" v={cfg.nfcReplacementFirst} setV={(v) => patch("nfcReplacementFirst", v)} />
            <Field label="NFC replacement (subsq)" v={cfg.nfcReplacementSubsequent} setV={(v) => patch("nfcReplacementSubsequent", v)} />
            <Field label="Express courier" v={cfg.expressCourier} setV={(v) => patch("expressCourier", v)} />
            <Field label="Birth-cert card" v={cfg.birthCertCardPrice} setV={(v) => patch("birthCertCardPrice", v)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recon thresholds</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <Field label="Flag at variance %" v={cfg.reconFlagPct} step="0.1" setV={(v) => patch("reconFlagPct", v)} />
            <Field label="Suspend at variance %" v={cfg.reconSuspendPct} step="0.1" setV={(v) => patch("reconSuspendPct", v)} />
            <Field label="Inspector coverage %/day" v={cfg.inspectorCoveragePctPerDay} setV={(v) => patch("inspectorCoveragePctPerDay", v)} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Vehicle-type allowances (litres / month)</CardTitle>
            <CardDescription>
              Live allowance map. Saving here propagates to <span className="font-medium">all users</span>
              who own that vehicle type — no per-vehicle migration needed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <VehicleAllowancesEditor
              value={cfg.vehicleAllowances ?? {}}
              onChange={(type, litres) => patchVehicleAllowance(type, litres)}
              onRemove={removeVehicleAllowance}
              onAdd={addVehicleAllowance}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Purpose formulas</CardTitle>
            <CardDescription>
              Reference text shown to UAO/UFO officers when they approve purpose-based applications
              (e.g. irrigation, generator, household_cooking). The actual approved litres are entered
              per application.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PurposeFormulasEditor
              value={cfg.purposeFormulas ?? {}}
              onChange={patchPurposeFormula}
              onRemove={removePurposeFormula}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Audit reason</CardTitle><CardDescription>Required for any change.</CardDescription></CardHeader>
          <CardContent>
            <Input value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Quarterly fee review per Energy Division memorandum 2026/04/137" />
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled><History className="h-4 w-4" /> History</Button>
        <Button variant="outline" disabled><Calendar className="h-4 w-4" /> Schedule</Button>
        <Button onClick={save} disabled={pending}><Save className="h-4 w-4" /> {pending ? "Saving…" : "Save changes"}</Button>
      </div>
    </>
  );
}

function Field({ label, v, setV, step = "1" }: { label: string; v: number; setV: (v: number) => void; step?: string }) {
  return (
    <div>
      <Label>{label}</Label>
      <Input type="number" step={step} value={v} onChange={(e) => setV(parseFloat(e.target.value || "0"))} />
    </div>
  );
}

function VehicleAllowancesEditor({
  value, onChange, onRemove, onAdd,
}: {
  value: Record<string, number>;
  onChange: (type: string, litres: number) => void;
  onRemove: (type: string) => void;
  onAdd: (type: string, litres: number) => void;
}) {
  const [newType, setNewType] = React.useState("");
  const [newLitres, setNewLitres] = React.useState<number>(0);

  const types = Object.keys(value).sort();

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {types.map((t) => (
          <div key={t} className="flex items-end gap-2 rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
            <div className="flex-1">
              <Label className="text-xs">{t.replace("_", " ")}</Label>
              <Input
                type="number" min={0}
                value={value[t]}
                onChange={(e) => onChange(t, parseInt(e.target.value || "0", 10))}
              />
            </div>
            <Button type="button" size="sm" variant="outline" onClick={() => onRemove(t)} title="Remove">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
        {types.length === 0 && (
          <div className="col-span-full rounded-md border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700">
            No vehicle types configured.
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/60">
        <div className="flex-1 min-w-40">
          <Label>Add vehicle type</Label>
          <Input
            placeholder="e.g. ambulance"
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
          />
        </div>
        <div className="w-32">
          <Label>Litres / month</Label>
          <Input
            type="number" min={0}
            value={newLitres}
            onChange={(e) => setNewLitres(parseInt(e.target.value || "0", 10))}
          />
        </div>
        <Button
          type="button" size="sm" variant="outline"
          onClick={() => { if (newType.trim()) { onAdd(newType, newLitres); setNewType(""); setNewLitres(0); } }}
        >
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
    </div>
  );
}

function PurposeFormulasEditor({
  value, onChange, onRemove,
}: {
  value: Record<string, string>;
  onChange: (kind: string, formula: string) => void;
  onRemove: (kind: string) => void;
}) {
  const kinds = Object.keys(value).sort();
  return (
    <div className="space-y-2">
      {kinds.map((k) => (
        <div key={k} className="flex items-end gap-2">
          <div className="w-40">
            <Label className="text-xs">{k.replace("_", " ")}</Label>
            <Input value={k} disabled className="text-xs" />
          </div>
          <div className="flex-1">
            <Label className="text-xs">Formula / guidance</Label>
            <Input value={value[k]} onChange={(e) => onChange(k, e.target.value)} />
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => onRemove(k)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
      {kinds.length === 0 && (
        <div className="rounded-md border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700">
          No purpose formulas configured.
        </div>
      )}
    </div>
  );
}

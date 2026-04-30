"use client";

import * as React from "react";
import { useTransition } from "react";
import { Save, RotateCcw } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateTanker } from "@/lib/db/mutations";
import { toast } from "sonner";

type Status = "idle" | "loading" | "in_transit" | "discharging";

export function TankerEditCard({
  tanker,
}: {
  tanker: { id: string; plate: string; capacityL: number; gpsDeviceId: string | null; status: Status };
}) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState({
    plate: tanker.plate,
    capacityL: tanker.capacityL,
    gpsDeviceId: tanker.gpsDeviceId ?? "",
    status: tanker.status,
  });

  const dirty =
    form.plate !== tanker.plate ||
    form.capacityL !== tanker.capacityL ||
    form.gpsDeviceId !== (tanker.gpsDeviceId ?? "") ||
    form.status !== tanker.status;

  function reset() {
    setForm({
      plate: tanker.plate,
      capacityL: tanker.capacityL,
      gpsDeviceId: tanker.gpsDeviceId ?? "",
      status: tanker.status,
    });
  }

  function save() {
    if (!form.plate.trim()) { toast.error("Plate is required"); return; }
    if (!form.capacityL || form.capacityL <= 0) { toast.error("Capacity must be > 0"); return; }
    start(async () => {
      try {
        await updateTanker({
          tankerId: tanker.id,
          plate: form.plate,
          capacityL: form.capacityL,
          gpsDeviceId: form.gpsDeviceId.trim() || null,
          status: form.status,
        });
        toast.success("Tanker updated");
      } catch (e: any) {
        toast.error(e?.message ?? "Update failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Edit tanker</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>Plate</Label>
            <Input value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} />
          </div>
          <div>
            <Label>Capacity (litres)</Label>
            <Input
              type="number" min={0}
              value={form.capacityL}
              onChange={(e) => setForm({ ...form, capacityL: parseInt(e.target.value || "0", 10) })}
            />
          </div>
          <div>
            <Label>GPS device ID</Label>
            <Input
              value={form.gpsDeviceId}
              onChange={(e) => setForm({ ...form, gpsDeviceId: e.target.value })}
              placeholder="gps-XXXX"
            />
          </div>
          <div>
            <Label>Status</Label>
            <Select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as Status })}
            >
              <option value="idle">Idle</option>
              <option value="loading">Loading</option>
              <option value="in_transit">In transit</option>
              <option value="discharging">Discharging</option>
            </Select>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/60">
          <Button variant="outline" onClick={reset} disabled={!dirty || pending}>
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
          <Button onClick={save} disabled={!dirty || pending}>
            <Save className="h-4 w-4" /> {pending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

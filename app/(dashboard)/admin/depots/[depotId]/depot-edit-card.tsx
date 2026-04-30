"use client";

import * as React from "react";
import { useTransition } from "react";
import { Save, RotateCcw } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateDepot } from "@/lib/db/mutations";
import { toast } from "sonner";

type ManagerOpt = { id: string; name: string; email: string };

export function DepotEditCard({
  depot, managers,
}: {
  depot: {
    id: string; bpcCode: string; name: string; district: string;
    managerUserId: string | null; geoLat: number | null; geoLng: number | null;
  };
  managers: ManagerOpt[];
}) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState({
    bpcCode: depot.bpcCode,
    name: depot.name,
    district: depot.district,
    managerUserId: depot.managerUserId ?? "",
    geoLat: depot.geoLat?.toString() ?? "",
    geoLng: depot.geoLng?.toString() ?? "",
  });

  const dirty =
    form.bpcCode !== depot.bpcCode ||
    form.name !== depot.name ||
    form.district !== depot.district ||
    form.managerUserId !== (depot.managerUserId ?? "") ||
    form.geoLat !== (depot.geoLat?.toString() ?? "") ||
    form.geoLng !== (depot.geoLng?.toString() ?? "");

  function reset() {
    setForm({
      bpcCode: depot.bpcCode,
      name: depot.name,
      district: depot.district,
      managerUserId: depot.managerUserId ?? "",
      geoLat: depot.geoLat?.toString() ?? "",
      geoLng: depot.geoLng?.toString() ?? "",
    });
  }

  function save() {
    if (!form.bpcCode.trim() || !form.name.trim() || !form.district.trim()) {
      toast.error("BPC code, name and district are required");
      return;
    }
    start(async () => {
      try {
        await updateDepot({
          depotId: depot.id,
          bpcCode: form.bpcCode,
          name: form.name,
          district: form.district,
          managerUserId: form.managerUserId || null,
          geoLat: form.geoLat === "" ? null : parseFloat(form.geoLat),
          geoLng: form.geoLng === "" ? null : parseFloat(form.geoLng),
        });
        toast.success("Depot updated");
      } catch (e: any) {
        toast.error(e?.message ?? "Update failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Edit depot</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>BPC code</Label>
            <Input value={form.bpcCode} onChange={(e) => setForm({ ...form, bpcCode: e.target.value })} />
          </div>
          <div>
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>District</Label>
            <Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>Manager (Depot Manager role)</Label>
            <Select
              value={form.managerUserId}
              onChange={(e) => setForm({ ...form, managerUserId: e.target.value })}
            >
              <option value="">— Unassigned —</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
              ))}
            </Select>
            <div className="mt-1 text-xs text-slate-500">
              Only users with the <span className="font-medium">Depot Manager</span> role appear here.
            </div>
          </div>
          <div>
            <Label>Geo lat (optional)</Label>
            <Input
              type="number" step="0.0001"
              value={form.geoLat}
              onChange={(e) => setForm({ ...form, geoLat: e.target.value })}
            />
          </div>
          <div>
            <Label>Geo lng (optional)</Label>
            <Input
              type="number" step="0.0001"
              value={form.geoLng}
              onChange={(e) => setForm({ ...form, geoLng: e.target.value })}
            />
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

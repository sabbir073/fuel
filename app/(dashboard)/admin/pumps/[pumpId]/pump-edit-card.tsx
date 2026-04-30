"use client";

import * as React from "react";
import { useTransition } from "react";
import { Save, RotateCcw } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updatePump } from "@/lib/db/mutations";
import { toast } from "sonner";

type OwnerOpt = { id: string; name: string; email: string };

export function PumpEditCard({
  pump, owners,
}: {
  pump: {
    id: string; name: string; bpcCode: string; district: string; upazila: string;
    ownerUserId: string | null; geoLat: number | null; geoLng: number | null;
  };
  owners: OwnerOpt[];
}) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState({
    name: pump.name,
    bpcCode: pump.bpcCode,
    district: pump.district,
    upazila: pump.upazila,
    ownerUserId: pump.ownerUserId ?? "",
    geoLat: pump.geoLat?.toString() ?? "",
    geoLng: pump.geoLng?.toString() ?? "",
  });

  const dirty =
    form.name !== pump.name ||
    form.bpcCode !== pump.bpcCode ||
    form.district !== pump.district ||
    form.upazila !== pump.upazila ||
    form.ownerUserId !== (pump.ownerUserId ?? "") ||
    form.geoLat !== (pump.geoLat?.toString() ?? "") ||
    form.geoLng !== (pump.geoLng?.toString() ?? "");

  function reset() {
    setForm({
      name: pump.name,
      bpcCode: pump.bpcCode,
      district: pump.district,
      upazila: pump.upazila,
      ownerUserId: pump.ownerUserId ?? "",
      geoLat: pump.geoLat?.toString() ?? "",
      geoLng: pump.geoLng?.toString() ?? "",
    });
  }

  function save() {
    if (!form.name.trim() || !form.bpcCode.trim() || !form.district.trim() || !form.upazila.trim()) {
      toast.error("Name, BPC code, district and upazila are required");
      return;
    }
    start(async () => {
      try {
        await updatePump({
          pumpId: pump.id,
          name: form.name,
          bpcCode: form.bpcCode,
          district: form.district,
          upazila: form.upazila,
          ownerUserId: form.ownerUserId || null,
          geoLat: form.geoLat === "" ? null : parseFloat(form.geoLat),
          geoLng: form.geoLng === "" ? null : parseFloat(form.geoLng),
        });
        toast.success("Pump updated");
      } catch (e: any) {
        toast.error(e?.message ?? "Update failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Edit pump details</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <Label>BPC code</Label>
            <Input value={form.bpcCode} onChange={(e) => setForm({ ...form, bpcCode: e.target.value })} />
          </div>
          <div>
            <Label>District</Label>
            <Input value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
          </div>
          <div>
            <Label>Upazila</Label>
            <Input value={form.upazila} onChange={(e) => setForm({ ...form, upazila: e.target.value })} />
          </div>
          <div className="md:col-span-2">
            <Label>Owner (Pump Owner role)</Label>
            <Select
              value={form.ownerUserId}
              onChange={(e) => setForm({ ...form, ownerUserId: e.target.value })}
            >
              <option value="">— Unassigned —</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>{o.name} ({o.email})</option>
              ))}
            </Select>
            <div className="mt-1 text-xs text-slate-500">
              Only users with the <span className="font-medium">Pump Owner</span> role appear here.
              Assign that role on the user's profile page first if you don't see them.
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

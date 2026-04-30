"use client";

import * as React from "react";
import { useTransition } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { createDispatch } from "@/lib/db/mutations";
import { toast } from "sonner";

export function DispatchForm({
  depots, pumps, tankers,
}: {
  depots: { id: string; label: string }[];
  pumps: { id: string; label: string }[];
  tankers: { id: string; label: string }[];
}) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState({
    depotId: depots[0]?.id ?? "",
    pumpId: pumps[0]?.id ?? "",
    tankerId: tankers[0]?.id ?? "",
    fuelType: "diesel" as "petrol" | "octane" | "diesel" | "cng" | "kerosene",
    volumeL: 18000,
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.depotId || !form.pumpId || !form.tankerId) {
      toast.error("Pick depot, pump, and tanker");
      return;
    }
    start(async () => {
      try {
        const r = await createDispatch(form);
        toast.success(`Dispatch created · ARC ${r.arc}`);
      } catch (e: any) {
        toast.error(e?.message ?? "Failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Create new dispatch</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-5">
          <div>
            <Label>From depot</Label>
            <Select value={form.depotId} onChange={(e) => setForm({ ...form, depotId: e.target.value })}>
              {depots.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </Select>
          </div>
          <div>
            <Label>To pump</Label>
            <Select value={form.pumpId} onChange={(e) => setForm({ ...form, pumpId: e.target.value })}>
              {pumps.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </div>
          <div>
            <Label>Tanker (idle)</Label>
            <Select value={form.tankerId} onChange={(e) => setForm({ ...form, tankerId: e.target.value })}>
              {tankers.length === 0 && <option value="">No idle tankers</option>}
              {tankers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Select>
          </div>
          <div>
            <Label>Fuel</Label>
            <Select value={form.fuelType} onChange={(e) => setForm({ ...form, fuelType: e.target.value as any })}>
              <option value="diesel">Diesel</option>
              <option value="petrol">Petrol</option>
              <option value="octane">Octane</option>
              <option value="cng">CNG</option>
              <option value="kerosene">Kerosene</option>
            </Select>
          </div>
          <div>
            <Label>Volume (L)</Label>
            <Input type="number" value={form.volumeL} onChange={(e) => setForm({ ...form, volumeL: Number(e.target.value) })} />
          </div>
          <div className="md:col-span-3 lg:col-span-5 flex justify-end">
            <Button type="submit" disabled={pending || tankers.length === 0}>
              <Plus className="h-4 w-4" /> {pending ? "Dispatching…" : "Create dispatch"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

"use client";

import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createTanker } from "@/lib/db/mutations";
import { toast } from "sonner";

export function NewTankerForm() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const [form, setForm] = React.useState({
    plate: "", capacityL: 22000, gpsDeviceId: "",
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.plate.trim()) { toast.error("Plate is required"); return; }
    if (!form.capacityL || form.capacityL <= 0) { toast.error("Capacity must be > 0"); return; }
    start(async () => {
      try {
        const out = await createTanker({
          plate: form.plate.trim(),
          capacityL: form.capacityL,
          gpsDeviceId: form.gpsDeviceId.trim() || undefined,
        });
        toast.success("Tanker created");
        router.push(`/admin/tankers/${out.id}`);
      } catch (e: any) {
        toast.error(e?.message ?? "Create failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Tanker details</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <Label>Plate</Label>
            <Input value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} placeholder="DHA-T-2117" />
          </div>
          <div>
            <Label>Capacity (litres)</Label>
            <Input
              type="number" min={0}
              value={form.capacityL}
              onChange={(e) => setForm({ ...form, capacityL: parseInt(e.target.value || "0", 10) })}
            />
          </div>
          <div className="md:col-span-2">
            <Label>GPS device ID (optional)</Label>
            <Input
              value={form.gpsDeviceId}
              onChange={(e) => setForm({ ...form, gpsDeviceId: e.target.value })}
              placeholder="gps-2117"
            />
            <div className="mt-1 text-xs text-slate-500">
              The device id ties this tanker to incoming GPS pings. Leave blank if the tanker is offline-only.
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create tanker"}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

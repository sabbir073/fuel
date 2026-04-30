"use client";

import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createPump } from "@/lib/db/mutations";
import { toast } from "sonner";

type OwnerOpt = { id: string; name: string; email: string };

export function NewPumpForm({ owners }: { owners: OwnerOpt[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const [form, setForm] = React.useState({
    bpcCode: "", name: "", district: "", upazila: "", ownerUserId: "",
  });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.bpcCode || !form.name || !form.district || !form.upazila) {
      toast.error("Name, BPC code, district and upazila are required");
      return;
    }
    start(async () => {
      try {
        const out = await createPump({
          bpcCode: form.bpcCode.trim(),
          name: form.name.trim(),
          district: form.district.trim(),
          upazila: form.upazila.trim(),
          ownerUserId: form.ownerUserId || undefined,
        });
        toast.success("Pump created");
        router.push(`/admin/pumps/${out.id}`);
      } catch (e: any) {
        toast.error(e?.message ?? "Create failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Pump details</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <Label>BPC Code</Label>
            <Input value={form.bpcCode} onChange={set("bpcCode")} placeholder="DHA-N-211" />
          </div>
          <div>
            <Label>Name</Label>
            <Input value={form.name} onChange={set("name")} placeholder="Dhaka N #211" />
          </div>
          <div>
            <Label>District</Label>
            <Input value={form.district} onChange={set("district")} placeholder="Dhaka" />
          </div>
          <div>
            <Label>Upazila</Label>
            <Input value={form.upazila} onChange={set("upazila")} placeholder="Mirpur" />
          </div>
          <div className="md:col-span-2">
            <Label>Owner (optional)</Label>
            <Select value={form.ownerUserId} onChange={set("ownerUserId")}>
              <option value="">— Unassigned —</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>{o.name} ({o.email})</option>
              ))}
            </Select>
            <div className="mt-1 text-xs text-slate-500">
              Only users with the <span className="font-medium">Pump Owner</span> role appear here.
              You can also leave this blank and assign an owner later from the pump's detail page.
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create pump"}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

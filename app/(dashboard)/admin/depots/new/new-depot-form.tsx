"use client";

import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createDepot } from "@/lib/db/mutations";
import { toast } from "sonner";

type ManagerOpt = { id: string; name: string; email: string };

export function NewDepotForm({ managers }: { managers: ManagerOpt[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const [form, setForm] = React.useState({
    bpcCode: "", name: "", district: "", managerUserId: "",
  });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.bpcCode || !form.name || !form.district) {
      toast.error("BPC code, name and district are required");
      return;
    }
    start(async () => {
      try {
        const out = await createDepot({
          bpcCode: form.bpcCode.trim(),
          name: form.name.trim(),
          district: form.district.trim(),
          managerUserId: form.managerUserId || undefined,
        });
        toast.success("Depot created");
        router.push(`/admin/depots/${out.id}`);
      } catch (e: any) {
        toast.error(e?.message ?? "Create failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Depot details</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <Label>BPC Code</Label>
            <Input value={form.bpcCode} onChange={set("bpcCode")} placeholder="DEP-CTG-NEW" />
          </div>
          <div>
            <Label>Name</Label>
            <Input value={form.name} onChange={set("name")} placeholder="New Chattogram Depot" />
          </div>
          <div className="md:col-span-2">
            <Label>District</Label>
            <Input value={form.district} onChange={set("district")} placeholder="Chattogram" />
          </div>
          <div className="md:col-span-2">
            <Label>Manager (optional)</Label>
            <Select value={form.managerUserId} onChange={set("managerUserId")}>
              <option value="">— Unassigned —</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.email})</option>
              ))}
            </Select>
            <div className="mt-1 text-xs text-slate-500">
              Only users with the <span className="font-medium">Depot Manager</span> role appear here.
              Assign that role on the user's profile page first if you don't see them.
            </div>
          </div>
          <div className="md:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.back()} disabled={pending}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create depot"}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

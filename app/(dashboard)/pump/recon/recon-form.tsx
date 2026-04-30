"use client";

import * as React from "react";
import { useTransition } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { submitRecon } from "@/lib/db/mutations";
import { toast } from "sonner";

export function ReconForm({ pumps }: { pumps: { id: string; name: string; code: string }[] }) {
  const [pending, start] = useTransition();
  const [pumpId, setPumpId] = React.useState(pumps[0]?.id ?? "");
  const [dipstickOpen, setDipstickOpen] = React.useState("");
  const [dipstickClose, setDipstickClose] = React.useState("");
  const [totalizerOpen, setTotalizerOpen] = React.useState("");
  const [totalizerClose, setTotalizerClose] = React.useState("");

  function submit() {
    if (!pumpId) return;
    const data = {
      pumpId,
      dipstickOpenL: parseInt(dipstickOpen || "0"),
      dipstickCloseL: parseInt(dipstickClose || "0"),
      totalizerOpen: parseInt(totalizerOpen || "0"),
      totalizerClose: parseInt(totalizerClose || "0"),
    };
    start(async () => {
      try {
        await submitRecon(data);
        toast.success("Recon submitted.");
        setDipstickOpen(""); setDipstickClose(""); setTotalizerOpen(""); setTotalizerClose("");
      } catch (e: any) {
        toast.error(e?.message ?? "Submit failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Submit daily reconciliation</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <Label>Pump</Label>
          <Select value={pumpId} onChange={(e) => setPumpId(e.target.value)}>
            {pumps.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.code})</option>)}
          </Select>
        </div>
        <div /> {/* spacer */}
        <div>
          <Label>Dipstick open (L)</Label>
          <Input type="number" value={dipstickOpen} onChange={(e) => setDipstickOpen(e.target.value)} placeholder="9000" />
        </div>
        <div>
          <Label>Dipstick close (L)</Label>
          <Input type="number" value={dipstickClose} onChange={(e) => setDipstickClose(e.target.value)} placeholder="8800" />
        </div>
        <div>
          <Label>Totalizer open</Label>
          <Input type="number" value={totalizerOpen} onChange={(e) => setTotalizerOpen(e.target.value)} placeholder="12000" />
        </div>
        <div>
          <Label>Totalizer close</Label>
          <Input type="number" value={totalizerClose} onChange={(e) => setTotalizerClose(e.target.value)} placeholder="12200" />
        </div>
        <div className="md:col-span-2 flex justify-end">
          <Button onClick={submit} disabled={pending}>{pending ? "Submitting…" : "Submit recon"}</Button>
        </div>
      </CardContent>
    </Card>
  );
}

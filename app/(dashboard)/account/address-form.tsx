"use client";

import * as React from "react";
import { useTransition } from "react";
import { Save, RotateCcw } from "lucide-react";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateMyAddress } from "@/lib/db/mutations";
import { BD_DIVISIONS } from "@/lib/bd-geo";
import { toast } from "sonner";

type Initial = {
  division: string;
  district: string;
  upazila: string;
  area: string;
  line: string;
};

export function AddressForm({ initial }: { initial: Initial }) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState(initial);

  const districts = React.useMemo(
    () => BD_DIVISIONS.find((d) => d.name === form.division)?.districts ?? [],
    [form.division],
  );

  const dirty =
    form.division !== initial.division ||
    form.district !== initial.district ||
    form.upazila !== initial.upazila ||
    form.area !== initial.area ||
    form.line !== initial.line;

  function reset() { setForm(initial); }

  function save() {
    start(async () => {
      try {
        await updateMyAddress({
          division: form.division || null,
          district: form.district || null,
          upazila: form.upazila || null,
          area: form.area || null,
          line: form.line || null,
        });
        toast.success("Address updated");
      } catch (e: any) {
        toast.error(e?.message ?? "Update failed");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label>Division</Label>
          <Select
            value={form.division}
            onChange={(e) => setForm({ ...form, division: e.target.value, district: "" })}
          >
            <option value="">Select division</option>
            {BD_DIVISIONS.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
          </Select>
        </div>
        <div>
          <Label>District</Label>
          <Select
            value={form.district}
            onChange={(e) => setForm({ ...form, district: e.target.value })}
            disabled={!form.division}
          >
            <option value="">{form.division ? "Select district" : "Pick division first"}</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </Select>
        </div>
        <div>
          <Label>Upazila / Thana</Label>
          <Input value={form.upazila} onChange={(e) => setForm({ ...form, upazila: e.target.value })} placeholder="e.g. Cumilla Sadar" />
        </div>
        <div>
          <Label>Area / Postcode</Label>
          <Input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. Kotbari, 3503" />
        </div>
      </div>
      <div>
        <Label>Full address</Label>
        <Textarea value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })} placeholder="House / road / village / lane" />
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/60">
        <Button variant="outline" onClick={reset} disabled={!dirty || pending}>
          <RotateCcw className="h-4 w-4" /> Reset
        </Button>
        <Button onClick={save} disabled={!dirty || pending}>
          <Save className="h-4 w-4" /> {pending ? "Saving…" : "Save address"}
        </Button>
      </div>
    </div>
  );
}

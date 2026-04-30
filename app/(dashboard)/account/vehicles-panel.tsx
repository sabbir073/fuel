"use client";

import * as React from "react";
import { useTransition } from "react";
import { Trash2, Plus, Car } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { addVehicle, removeVehicle } from "@/lib/db/mutations";
import { toast } from "sonner";

type Vehicle = {
  id: string;
  brtaRegNo: string;
  plate: string;
  type: string;
  engineCc: number | null;
  status: string;
  allowanceL: number;
};

type VehicleType = "motorcycle" | "private_car" | "cng_rickshaw" | "lcv" | "bus" | "truck" | "tractor";

const VEHICLE_LABEL: Record<string, string> = {
  motorcycle: "Motorcycle",
  private_car: "Private car",
  cng_rickshaw: "CNG / auto-rickshaw",
  lcv: "Light commercial vehicle",
  bus: "Bus",
  truck: "Truck",
  tractor: "Tractor",
};

export function VehiclesPanel({
  vehicles, vehicleAllowances,
}: {
  vehicles: Vehicle[];
  vehicleAllowances: Record<string, number>;
}) {
  const [pending, start] = useTransition();
  const { askConfirm, dialog } = useDialogs();
  const [addOpen, setAddOpen] = React.useState(false);

  async function remove(v: Vehicle) {
    const ok = await askConfirm({
      title: `Remove ${v.plate}?`,
      body: "The vehicle will be detached from your account. Past sales remain in your history.",
      destructive: true,
      confirmText: "Remove",
    });
    if (!ok) return;
    start(async () => {
      try {
        await removeVehicle(v.id);
        toast.success("Vehicle removed");
      } catch (e: any) {
        toast.error(e?.message ?? "Remove failed");
      }
    });
  }

  return (
    <>
      {dialog}

      {vehicles.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700">
          No vehicles linked to your account yet.
        </div>
      ) : (
        <div className="space-y-2">
          {vehicles.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                  <Car className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-medium">
                    {v.plate} <span className="text-xs text-slate-500 capitalize">· {v.type.replace("_", " ")}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    BRTA <span className="font-mono">{v.brtaRegNo}</span>
                    {v.engineCc ? <> · {v.engineCc}cc</> : null}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="brand">{v.allowanceL} L/mo</Badge>
                <Badge tone={v.status === "active" ? "green" : "slate"}>{v.status}</Badge>
                <Button size="sm" variant="outline" onClick={() => remove(v)} disabled={pending}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={() => setAddOpen(true)} disabled={pending}>
          <Plus className="h-4 w-4" /> Add vehicle
        </Button>
      </div>

      {addOpen && (
        <AddVehicleDialog
          vehicleAllowances={vehicleAllowances}
          onClose={() => setAddOpen(false)}
        />
      )}
    </>
  );
}

function AddVehicleDialog({
  vehicleAllowances, onClose,
}: { vehicleAllowances: Record<string, number>; onClose: () => void }) {
  const [pending, start] = useTransition();
  const types = (Object.keys(vehicleAllowances) as VehicleType[]).filter((t) => t in VEHICLE_LABEL);
  const [form, setForm] = React.useState({
    brtaRegNo: "",
    plate: "",
    type: (types[0] ?? "motorcycle") as VehicleType,
    engineCc: 125,
  });

  function submit() {
    if (!form.brtaRegNo.trim() || !form.plate.trim()) {
      toast.error("BRTA registration and plate are required.");
      return;
    }
    start(async () => {
      try {
        await addVehicle({
          brtaRegNo: form.brtaRegNo.trim(),
          plate: form.plate.trim(),
          type: form.type,
          engineCc: form.engineCc,
        });
        toast.success("Vehicle added");
        onClose();
      } catch (e: any) {
        const msg = e?.message ?? "Add failed";
        if (msg.includes("brta_reg_no") || msg === "BRTA_REG_TAKEN") {
          toast.error("This BRTA registration is already linked to another account.");
        } else {
          toast.error(msg);
        }
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Add a vehicle"
      description="The monthly allowance is set live by gov't policy — we just look it up by vehicle type."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Adding…" : "Add vehicle"}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <Label>Vehicle type</Label>
          <Select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as VehicleType })}
          >
            {types.map((t) => (
              <option key={t} value={t}>
                {VEHICLE_LABEL[t]} · {vehicleAllowances[t]} L/mo
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>BRTA registration</Label>
          <Input
            value={form.brtaRegNo}
            onChange={(e) => setForm({ ...form, brtaRegNo: e.target.value })}
            placeholder="DHAKA-METRO-LA-12-3456"
          />
        </div>
        <div>
          <Label>Plate</Label>
          <Input
            value={form.plate}
            onChange={(e) => setForm({ ...form, plate: e.target.value })}
            placeholder="DHA-LA-12-3456"
          />
        </div>
        <div>
          <Label>Engine CC</Label>
          <Input
            type="number"
            value={form.engineCc}
            onChange={(e) => setForm({ ...form, engineCc: parseInt(e.target.value || "0", 10) })}
          />
        </div>
        <div className="md:col-span-2 rounded-md bg-brand-50 p-3 text-xs dark:bg-brand-900/20">
          <span className="text-slate-700 dark:text-slate-300">
            Live allowance for <span className="font-medium">{VEHICLE_LABEL[form.type]}</span>:
          </span>{" "}
          <span className="font-semibold text-brand-700 dark:text-brand-300">
            {vehicleAllowances[form.type] ?? 0} L / month
          </span>
        </div>
      </div>
    </Dialog>
  );
}

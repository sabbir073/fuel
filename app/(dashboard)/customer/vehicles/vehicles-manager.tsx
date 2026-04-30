"use client";

import * as React from "react";
import { useTransition } from "react";
import { Plus, Pencil, Trash2, Car, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { addVehicle, updateVehicle, removeVehicle, transferVehicle } from "@/lib/db/mutations";
import { toast } from "sonner";

const ADD_ERROR_MESSAGES: Record<string, string> = {
  BRTA_REG_REQUIRED: "BRTA registration number is required.",
  PLATE_REQUIRED: "Vehicle plate is required.",
  BRTA_REG_ALREADY_YOURS: "You've already registered this vehicle.",
  BRTA_REG_TAKEN_BY_ANOTHER: "This BRTA registration is already linked to another account. If you bought it from them, ask them to transfer it to you.",
  PLATE_ALREADY_YOURS: "You've already registered a vehicle with this plate.",
  PLATE_TAKEN_BY_ANOTHER: "This plate is already linked to another account. Ask the previous owner to transfer it to you.",
};

const TRANSFER_ERROR_MESSAGES: Record<string, string> = {
  RECIPIENT_REQUIRED: "Enter the recipient's email or phone.",
  RECIPIENT_NOT_FOUND: "No NSFS account found with that email or phone. The recipient must register first.",
  CANNOT_TRANSFER_TO_SELF: "That's your own account.",
  RECIPIENT_NOT_ACTIVE: "Recipient's account is disabled — they cannot receive vehicles.",
};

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

export function VehiclesManager({
  vehicles, vehicleAllowances,
}: {
  vehicles: Vehicle[];
  vehicleAllowances: Record<string, number>;
}) {
  const [pending, start] = useTransition();
  const { askConfirm, dialog } = useDialogs();
  const [addOpen, setAddOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<Vehicle | null>(null);
  const [transferTarget, setTransferTarget] = React.useState<Vehicle | null>(null);

  async function remove(v: Vehicle) {
    const ok = await askConfirm({
      title: `Remove ${v.plate}?`,
      body: "The vehicle is detached from your account and its allowance is removed from your quota. Past sales remain in your history.",
      destructive: true,
      confirmText: "Remove vehicle",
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
        <div className="rounded-md border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700">
          No vehicles registered yet. Click <span className="font-medium">Add vehicle</span> to register your first.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {vehicles.map((v) => (
            <div
              key={v.id}
              className="flex items-start gap-3 rounded-md border border-slate-200 p-4 dark:border-slate-800"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <Car className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold capitalize">{(VEHICLE_LABEL[v.type] ?? v.type).replace("_", " ")}</span>
                  <Badge tone={v.status === "active" ? "green" : "slate"}>{v.status}</Badge>
                </div>
                <div className="mt-1 text-sm font-mono">{v.plate}</div>
                <div className="text-xs text-slate-500">
                  BRTA <span className="font-mono">{v.brtaRegNo}</span>
                  {v.engineCc ? <> · {v.engineCc}cc</> : null}
                </div>
                <div className="mt-2">
                  <Badge tone="brand">{v.allowanceL} L / month</Badge>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Button size="sm" variant="outline" onClick={() => setEditTarget(v)} disabled={pending}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button size="sm" variant="outline" onClick={() => setTransferTarget(v)} disabled={pending}>
                  <Send className="h-3.5 w-3.5" /> Transfer
                </Button>
                <Button size="sm" variant="outline" onClick={() => remove(v)} disabled={pending}>
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Button onClick={() => setAddOpen(true)} disabled={pending}>
          <Plus className="h-4 w-4" /> Add vehicle
        </Button>
      </div>

      {addOpen && (
        <AddVehicleDialog
          vehicleAllowances={vehicleAllowances}
          onClose={() => setAddOpen(false)}
        />
      )}
      {editTarget && (
        <EditVehicleDialog
          vehicle={editTarget}
          vehicleAllowances={vehicleAllowances}
          onClose={() => setEditTarget(null)}
        />
      )}
      {transferTarget && (
        <TransferVehicleDialog
          vehicle={transferTarget}
          onClose={() => setTransferTarget(null)}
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
        toast.success("Vehicle added · quota updated");
        onClose();
      } catch (e: any) {
        const msg = e?.message ?? "Add failed";
        toast.error(ADD_ERROR_MESSAGES[msg] ?? msg);
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Add a vehicle"
      description="Allowance is read live from gov't policy when you save — no manual entry."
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
          <Label>Vehicle plate</Label>
          <Input
            value={form.plate}
            onChange={(e) => setForm({ ...form, plate: e.target.value })}
            placeholder="DHA-LA-12-3456"
          />
        </div>
        <div>
          <Label>Engine CC</Label>
          <Input
            type="number" min={0}
            value={form.engineCc}
            onChange={(e) => setForm({ ...form, engineCc: parseInt(e.target.value || "0", 10) })}
          />
        </div>
        <div className="md:col-span-2 rounded-md bg-brand-50 p-3 text-xs dark:bg-brand-900/20">
          Live allowance for <span className="font-medium">{VEHICLE_LABEL[form.type]}</span>:{" "}
          <span className="font-semibold text-brand-700 dark:text-brand-300">{vehicleAllowances[form.type] ?? 0} L / month</span>
        </div>
      </div>
    </Dialog>
  );
}

function EditVehicleDialog({
  vehicle, vehicleAllowances, onClose,
}: {
  vehicle: Vehicle;
  vehicleAllowances: Record<string, number>;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const types = (Object.keys(vehicleAllowances) as VehicleType[]).filter((t) => t in VEHICLE_LABEL);
  const [form, setForm] = React.useState({
    plate: vehicle.plate,
    engineCc: vehicle.engineCc ?? 0,
    type: vehicle.type as VehicleType,
    status: vehicle.status as "active" | "transferred" | "scrapped",
  });

  const dirty =
    form.plate !== vehicle.plate ||
    form.engineCc !== (vehicle.engineCc ?? 0) ||
    form.type !== vehicle.type ||
    form.status !== vehicle.status;

  const newAllowance = vehicleAllowances[form.type] ?? 0;
  const allowanceWillChange = form.type !== vehicle.type;

  function submit() {
    if (!form.plate.trim()) {
      toast.error("Plate is required.");
      return;
    }
    start(async () => {
      try {
        await updateVehicle({
          vehicleId: vehicle.id,
          plate: form.plate,
          engineCc: form.engineCc || null,
          type: form.type,
          status: form.status,
        });
        toast.success("Vehicle updated");
        onClose();
      } catch (e: any) {
        toast.error(e?.message ?? "Update failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Edit ${vehicle.plate}`}
      description="BRTA registration cannot be changed — it's tied to ownership records."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={!dirty || pending}>{pending ? "Saving…" : "Save changes"}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <Label>BRTA registration (read-only)</Label>
          <Input value={vehicle.brtaRegNo} disabled className="font-mono text-xs" />
        </div>
        <div>
          <Label>Plate</Label>
          <Input
            value={form.plate}
            onChange={(e) => setForm({ ...form, plate: e.target.value })}
          />
        </div>
        <div>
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
          <Label>Engine CC</Label>
          <Input
            type="number" min={0}
            value={form.engineCc}
            onChange={(e) => setForm({ ...form, engineCc: parseInt(e.target.value || "0", 10) })}
          />
        </div>
        <div className="md:col-span-2">
          <Label>Status</Label>
          <Select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as any })}
          >
            <option value="active">Active</option>
            <option value="transferred">Transferred (sold / changed hands)</option>
            <option value="scrapped">Scrapped</option>
          </Select>
          <div className="mt-1 text-xs text-slate-500">
            Non-active vehicles still appear here but stop counting toward your quota.
          </div>
        </div>

        {allowanceWillChange && (
          <div className="md:col-span-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
            Changing the vehicle type will update the monthly allowance to <span className="font-semibold">{newAllowance} L / month</span> on save.
          </div>
        )}
      </div>
    </Dialog>
  );
}

function TransferVehicleDialog({
  vehicle, onClose,
}: { vehicle: Vehicle; onClose: () => void }) {
  const [pending, start] = useTransition();
  const { askConfirm, dialog: confirmDialog } = useDialogs();
  const [recipient, setRecipient] = React.useState("");
  const [reason, setReason] = React.useState("");

  async function submit() {
    if (!recipient.trim()) {
      toast.error("Enter the recipient's email or phone.");
      return;
    }
    const ok = await askConfirm({
      title: "Transfer ownership?",
      body: `Vehicle ${vehicle.plate} (BRTA ${vehicle.brtaRegNo}) will move to ${recipient.trim()}. This action cannot be undone — they must transfer it back.`,
      destructive: true,
      confirmText: "Transfer vehicle",
    });
    if (!ok) return;
    start(async () => {
      try {
        await transferVehicle({
          vehicleId: vehicle.id,
          recipientIdentifier: recipient.trim(),
          reason: reason.trim() || undefined,
        });
        toast.success("Vehicle transferred · ownership moved to recipient");
        onClose();
      } catch (e: any) {
        const msg = e?.message ?? "Transfer failed";
        toast.error(TRANSFER_ERROR_MESSAGES[msg] ?? msg);
      }
    });
  }

  return (
    <>
      {confirmDialog}
      <Dialog
        open
        onClose={onClose}
        title={`Transfer ${vehicle.plate}`}
        description="Move ownership of this vehicle to another NSFS user. They will inherit it as an active vehicle on their account, and the matching monthly allowance will be added to their quota."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
            <Button onClick={submit} disabled={pending}>{pending ? "Transferring…" : "Transfer"}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
            Transfers are immediate and audit-logged. The recipient must already have an
            NSFS account — ask them to register first if they don't.
          </div>
          <div>
            <Label>Recipient email or phone</Label>
            <Input
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="recipient@example.com  or  01XXXXXXXXX"
              autoFocus
            />
            <div className="mt-1 text-xs text-slate-500">
              We use email if it contains "@", otherwise we treat it as a Bangladesh phone number.
            </div>
          </div>
          <div>
            <Label>Reason (optional)</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Sold to buyer / family transfer"
            />
          </div>
        </div>
      </Dialog>
    </>
  );
}

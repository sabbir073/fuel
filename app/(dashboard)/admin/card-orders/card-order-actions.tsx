"use client";

import * as React from "react";
import { useTransition } from "react";
import { ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { updateCardOrderStatus, cancelCardOrder } from "@/lib/db/mutations";
import { toast } from "sonner";

const NEXT_STATES: Record<string, { value: string; label: string }[]> = {
  pending_payment: [{ value: "paid", label: "Mark paid" }],
  paid:            [{ value: "in_production", label: "Move to production" }],
  in_production:   [{ value: "ready_pickup", label: "Ready for pickup" }, { value: "shipped", label: "Mark shipped" }],
  ready_pickup:    [{ value: "delivered", label: "Mark delivered" }],
  shipped:         [{ value: "delivered", label: "Mark delivered" }],
  delivered:       [],
  cancelled:       [],
};

export function CardOrderActions({ orderId, status }: { orderId: string; status: string }) {
  const [pending, start] = useTransition();
  const { askText, askConfirm, dialog: confirmDialog } = useDialogs();
  const [shipOpen, setShipOpen] = React.useState(false);

  const next = NEXT_STATES[status] ?? [];
  const canCancel = status !== "delivered" && status !== "cancelled";

  function advance(value: string, label: string) {
    if (value === "shipped") {
      // Open the ship dialog so admin can attach courier + tracking
      setShipOpen(true);
      return;
    }
    runAsync(async () => {
      const ok = await askConfirm({
        title: `${label}?`,
        body: `The order will be moved to "${value.replace("_", " ")}". The customer sees this on their card page.`,
        confirmText: label,
      });
      if (!ok) return;
      try {
        await updateCardOrderStatus({ orderId, newStatus: value as any });
        toast.success(`Order ${value.replace("_", " ")}`);
      } catch (e: any) {
        toast.error(e?.message ?? "Update failed");
      }
    });
  }

  function cancel() {
    runAsync(async () => {
      const reason = await askText({
        title: "Cancel order",
        description: "If the fee was already paid, it will be refunded to the customer's wallet automatically.",
        label: "Reason",
        multiline: true,
        required: true,
        minLength: 3,
        confirmText: "Cancel order",
      });
      if (!reason) return;
      try {
        await cancelCardOrder(orderId, reason);
        toast.success("Order cancelled · fee refunded if applicable");
      } catch (e: any) {
        toast.error(e?.message ?? "Cancel failed");
      }
    });
  }

  function runAsync(fn: () => Promise<void>) {
    void (async () => {
      await fn();
    })();
  }

  return (
    <>
      {confirmDialog}
      <div className="flex flex-wrap gap-1.5">
        {next.map((n) => (
          <Button
            key={n.value}
            size="sm"
            variant={n.value === "delivered" ? "primary" : "outline"}
            onClick={() => advance(n.value, n.label)}
            disabled={pending}
          >
            {n.label} <ChevronRight className="h-3 w-3" />
          </Button>
        ))}
        {canCancel && (
          <Button size="sm" variant="outline" onClick={cancel} disabled={pending}>
            <X className="h-3.5 w-3.5" /> Cancel
          </Button>
        )}
        {next.length === 0 && !canCancel && (
          <span className="text-xs text-slate-400">—</span>
        )}
      </div>

      {shipOpen && (
        <ShipDialog
          orderId={orderId}
          onClose={() => setShipOpen(false)}
          onShipped={() => { setShipOpen(false); }}
        />
      )}
    </>
  );
}

function ShipDialog({ orderId, onClose, onShipped }: { orderId: string; onClose: () => void; onShipped: () => void }) {
  const [pending, start] = useTransition();
  const [courier, setCourier] = React.useState("Sundarban Courier");
  const [tracking, setTracking] = React.useState("");

  function submit() {
    if (!tracking.trim()) { toast.error("Tracking ID required"); return; }
    start(async () => {
      try {
        await updateCardOrderStatus({
          orderId, newStatus: "shipped",
          courierPartner: courier.trim() || undefined,
          trackingId: tracking.trim(),
        });
        toast.success("Marked shipped");
        onShipped();
      } catch (e: any) {
        toast.error(e?.message ?? "Ship failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Mark order as shipped"
      description="Attach the courier partner and tracking ID — the customer will see this on their card page."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Saving…" : "Mark shipped"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label>Courier partner</Label>
          <Select value={courier} onChange={(e) => setCourier(e.target.value)}>
            <option>Sundarban Courier</option>
            <option>RedX</option>
            <option>SA Paribahan</option>
            <option>Pathao</option>
            <option>BPC internal</option>
          </Select>
        </div>
        <div>
          <Label>Tracking ID</Label>
          <Input
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            placeholder="e.g. SC-2026-44193821"
            autoFocus
          />
        </div>
      </div>
    </Dialog>
  );
}

"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { markDispatchInTransit, recordPumpReceipt } from "@/lib/db/mutations";
import { toast } from "sonner";

export function DispatchActions({ dispatchId, status, volumeL }: { dispatchId: string; status: string; volumeL: number }) {
  const [pending, start] = useTransition();
  const { askText, askConfirm, dialog } = useDialogs();

  async function dispatch() {
    const ok = await askConfirm({
      title: "Mark in transit?",
      body: `Tanker will be marked in-transit. ARC + GPS tracking starts.`,
      confirmText: "Confirm dispatch",
    });
    if (!ok) return;
    start(async () => {
      try {
        await markDispatchInTransit(dispatchId);
        toast.success("Marked in-transit");
      } catch (e: any) {
        toast.error(e?.message ?? "Failed");
      }
    });
  }

  async function receive() {
    const ans = await askText({
      title: "Record pump receipt",
      description: `Dispatched volume: ${volumeL.toLocaleString()} L. Enter the actual received volume from the pump's tanker meter.`,
      label: "Received volume (L)",
      placeholder: String(volumeL),
      inputType: "number",
      required: true,
      confirmText: "Record receipt",
    });
    if (!ans) return;
    const received = Number(ans);
    if (Number.isNaN(received) || received <= 0) {
      toast.error("Invalid volume");
      return;
    }
    start(async () => {
      try {
        await recordPumpReceipt({ dispatchId, receivedVolumeL: received });
        const variance = volumeL - received;
        toast.success(`Receipt recorded · variance ${variance.toLocaleString()} L`);
      } catch (e: any) {
        toast.error(e?.message ?? "Failed");
      }
    });
  }

  if (status === "loading") {
    return (
      <>
        {dialog}
        <Button size="sm" variant="primary" onClick={dispatch} disabled={pending}>Dispatch</Button>
      </>
    );
  }
  if (status === "in_transit" || status === "discharging") {
    return (
      <>
        {dialog}
        <Button size="sm" variant="primary" onClick={receive} disabled={pending}>Record receipt</Button>
      </>
    );
  }
  return <span className="text-xs text-slate-400">—</span>;
}

"use client";

import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { suspendPump, activatePump, deletePump } from "@/lib/db/mutations";
import { toast } from "sonner";

export function PumpDetailActions({ pumpId, status }: { pumpId: string; status: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const { askText, askConfirm, dialog } = useDialogs();

  async function toggleStatus() {
    let reason: string | null = null;
    if (status === "active") {
      reason = await askText({
        title: "Suspend pump",
        description: "The pump will stop accepting sales immediately. A sanction record is created and the audit log is updated.",
        label: "Reason for suspension",
        multiline: true,
        required: true,
        minLength: 3,
        confirmText: "Suspend",
      });
      if (!reason) return;
    } else {
      const ok = await askConfirm({
        title: "Activate pump?",
        body: "The pump will resume operations immediately.",
        confirmText: "Activate",
      });
      if (!ok) return;
    }
    start(async () => {
      try {
        if (status === "active") {
          await suspendPump(pumpId, reason!);
          toast.success("Pump suspended");
        } else {
          await activatePump(pumpId);
          toast.success("Pump activated");
        }
      } catch (e: any) {
        toast.error(e?.message ?? "Action failed");
      }
    });
  }

  async function remove() {
    const ok = await askConfirm({
      title: "Delete pump?",
      body: "This permanently removes the pump. Allowed only if there are no sales or dispatches on record. For pumps with history, use Suspend instead.",
      destructive: true,
      confirmText: "Delete pump",
    });
    if (!ok) return;
    start(async () => {
      try {
        await deletePump(pumpId);
        toast.success("Pump deleted");
        router.push("/admin/pumps");
      } catch (e: any) {
        const msg = e?.message ?? "Delete failed";
        if (msg.includes("HAS_SALES") || msg.includes("HAS_DISPATCHES")) {
          toast.error("Pump has sales or dispatches — suspend instead.");
        } else {
          toast.error(msg);
        }
      }
    });
  }

  return (
    <>
      {dialog}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={status === "active" ? "danger" : "primary"}
          onClick={toggleStatus}
          disabled={pending}
        >
          {status === "active" ? <><Pause className="h-4 w-4" /> Suspend</> : <><Play className="h-4 w-4" /> Activate</>}
        </Button>
        <Button size="sm" variant="outline" onClick={remove} disabled={pending}>
          <Trash2 className="h-4 w-4" /> Delete
        </Button>
      </div>
    </>
  );
}

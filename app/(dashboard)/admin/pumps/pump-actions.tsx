"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { suspendPump, activatePump } from "@/lib/db/mutations";
import { toast } from "sonner";

export function PumpRowActions({ pumpId, status }: { pumpId: string; status: string }) {
  const [pending, start] = useTransition();
  const { askText, askConfirm, dialog } = useDialogs();

  async function toggle() {
    let reason: string | null = null;
    let ok = false;
    if (status === "active") {
      reason = await askText({
        title: "Suspend pump",
        description: "Pump will be marked as suspended. A sanction record is created and the audit log is updated.",
        label: "Reason for suspension",
        multiline: true,
        required: true,
        minLength: 3,
        confirmText: "Suspend",
      });
      if (!reason) return;
    } else {
      ok = await askConfirm({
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

  return (
    <>
      {dialog}
      <div className="flex gap-2">
        <Link href={`/admin/pumps/${pumpId}`}>
          <Button size="sm" variant="outline">Manage</Button>
        </Link>
        <Button size="sm" variant={status === "active" ? "danger" : "primary"} onClick={toggle} disabled={pending}>
          {status === "active" ? "Suspend" : "Activate"}
        </Button>
      </div>
    </>
  );
}

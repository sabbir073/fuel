"use client";

import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { deleteTanker } from "@/lib/db/mutations";
import { toast } from "sonner";

export function TankerDetailActions({
  tankerId, dispatchCount, onTrip,
}: { tankerId: string; dispatchCount: number; onTrip: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const { askConfirm, dialog } = useDialogs();

  async function remove() {
    if (onTrip) { toast.error("Tanker is currently on a trip — finish the trip first."); return; }
    if (dispatchCount > 0) { toast.error("Tanker has dispatches on record — cannot delete."); return; }
    const ok = await askConfirm({
      title: "Delete tanker?",
      body: "This permanently removes the tanker. Allowed only if it is idle and has no dispatches on record.",
      destructive: true,
      confirmText: "Delete tanker",
    });
    if (!ok) return;
    start(async () => {
      try {
        await deleteTanker(tankerId);
        toast.success("Tanker deleted");
        router.push("/admin/tankers");
      } catch (e: any) {
        const msg = e?.message ?? "Delete failed";
        if (msg.includes("ON_TRIP")) toast.error("Tanker is currently on a trip.");
        else if (msg.includes("HAS_DISPATCHES")) toast.error("Tanker has dispatches on record.");
        else toast.error(msg);
      }
    });
  }

  return (
    <>
      {dialog}
      <Button size="sm" variant="outline" onClick={remove} disabled={pending}>
        <Trash2 className="h-4 w-4" /> Delete
      </Button>
    </>
  );
}

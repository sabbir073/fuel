"use client";

import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { deleteDepot } from "@/lib/db/mutations";
import { toast } from "sonner";

export function DepotDetailActions({ depotId, dispatchCount }: { depotId: string; dispatchCount: number }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const { askConfirm, dialog } = useDialogs();

  async function remove() {
    if (dispatchCount > 0) {
      toast.error("Depot has dispatches on record — cannot delete.");
      return;
    }
    const ok = await askConfirm({
      title: "Delete depot?",
      body: "This permanently removes the depot. Allowed only if there are no dispatches on record.",
      destructive: true,
      confirmText: "Delete depot",
    });
    if (!ok) return;
    start(async () => {
      try {
        await deleteDepot(depotId);
        toast.success("Depot deleted");
        router.push("/admin/depots");
      } catch (e: any) {
        const msg = e?.message ?? "Delete failed";
        if (msg.includes("HAS_DISPATCHES")) {
          toast.error("Depot has dispatches on record — cannot delete.");
        } else {
          toast.error(msg);
        }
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

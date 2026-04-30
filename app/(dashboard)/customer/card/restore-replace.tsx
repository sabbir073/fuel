"use client";

import { useTransition } from "react";
import { RotateCcw, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { requestCardRestore, requestCardReplacement } from "@/lib/db/mutations";
import { toast } from "sonner";

export function RestoreOrReplaceButtons({ cardId, canRestore }: { cardId: string; canRestore: boolean }) {
  const [pending, start] = useTransition();
  const { askText, dialog } = useDialogs();

  async function restore() {
    const reason = await askText({
      title: "Request card restore",
      description: "Tell us why this card should be restored. Admin will review your request.",
      label: "Reason",
      placeholder: "e.g. Found the card / reported lost by mistake",
      multiline: true,
      required: true,
      minLength: 5,
      confirmText: "Submit request",
    });
    if (!reason) return;
    start(async () => {
      try {
        await requestCardRestore(cardId, reason);
        toast.success("Restore request submitted · awaiting admin approval");
      } catch (e: any) {
        toast.error(e?.message ?? "Request failed");
      }
    });
  }

  async function replace() {
    const reason = await askText({
      title: "Request replacement card",
      description: "Once admin approves, the old card is deleted and a brand-new card with a fresh 8-digit ID is generated automatically.",
      label: "Reason",
      placeholder: "e.g. Card lost / stolen / damaged",
      multiline: true,
      required: true,
      minLength: 5,
      confirmText: "Submit request",
    });
    if (!reason) return;
    start(async () => {
      try {
        await requestCardReplacement(cardId, reason);
        toast.success("Replacement request submitted · admin will issue a new card on approval");
      } catch (e: any) {
        toast.error(e?.message ?? "Request failed");
      }
    });
  }

  return (
    <>
      {dialog}
      <div className="flex flex-wrap gap-2">
        {canRestore && (
          <Button size="sm" variant="outline" onClick={restore} disabled={pending}>
            <RotateCcw className="h-3.5 w-3.5" /> Request restore
          </Button>
        )}
        <Button size="sm" variant="primary" onClick={replace} disabled={pending}>
          <RefreshCw className="h-3.5 w-3.5" /> Request replacement
        </Button>
      </div>
    </>
  );
}

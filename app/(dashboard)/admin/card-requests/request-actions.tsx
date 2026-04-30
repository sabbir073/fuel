"use client";

import { useTransition } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { approveCardRequest, rejectCardRequest } from "@/lib/db/mutations";
import { toast } from "sonner";

export function RequestActions({ requestId, kind }: { requestId: string; kind: "restore" | "replacement" }) {
  const [pending, start] = useTransition();
  const { askText, askConfirm, dialog } = useDialogs();

  async function approve() {
    const ok = await askConfirm({
      title: kind === "restore" ? "Approve restore?" : "Approve replacement?",
      body: kind === "restore"
        ? "The old card will be returned to active state with the same 8-digit ID."
        : "The old card will be hard-deleted and a brand-new card with a fresh 8-digit ID will be issued.",
      confirmText: "Approve",
    });
    if (!ok) return;

    const note = await askText({
      title: "Approval note (optional)",
      label: "Note for the audit log",
      placeholder: "Anything to record? Leave blank to skip.",
      multiline: true,
      confirmText: "Save & approve",
    });
    // note can be null (cancelled) or "" (empty) — treat both as no note
    start(async () => {
      try {
        const r = await approveCardRequest(requestId, note ?? undefined);
        if (kind === "replacement" && r.newCardId8) {
          toast.success(`Approved · new card issued: ${r.newCardId8.replace(/^(\d{4})(\d{4})$/, "$1-$2")}`);
        } else {
          toast.success("Approved · card restored to active");
        }
      } catch (e: any) {
        toast.error(e?.message ?? "Approval failed");
      }
    });
  }

  async function reject() {
    const reason = await askText({
      title: "Reject request",
      description: "The user will see your reason in their card requests history.",
      label: "Reason",
      multiline: true,
      required: true,
      minLength: 3,
      confirmText: "Reject",
    });
    if (!reason) return;
    start(async () => {
      try {
        await rejectCardRequest(requestId, reason);
        toast.success("Request rejected");
      } catch (e: any) {
        toast.error(e?.message ?? "Rejection failed");
      }
    });
  }

  return (
    <>
      {dialog}
      <div className="flex gap-2">
        <Button size="sm" variant="primary" onClick={approve} disabled={pending}>
          <Check className="h-3.5 w-3.5" /> Approve
        </Button>
        <Button size="sm" variant="danger" onClick={reject} disabled={pending}>
          <X className="h-3.5 w-3.5" /> Reject
        </Button>
      </div>
    </>
  );
}

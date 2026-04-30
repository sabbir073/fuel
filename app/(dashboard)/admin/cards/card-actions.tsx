"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { adminFreezeCard, adminRevokeCard } from "@/lib/db/mutations";
import { toast } from "sonner";

export function CardRowActions({ cardId, state }: { cardId: string; state: string }) {
  const [pending, start] = useTransition();
  const { askText, dialog } = useDialogs();
  const isRevoked = state.startsWith("revoked");
  const isFrozen = state === "frozen";

  async function freeze() {
    const reason = await askText({
      title: "System-side freeze",
      description: "The card will be refused at every pump. The customer will see your reason on their card page.",
      label: "Reason",
      multiline: true,
      required: true,
      minLength: 3,
      confirmText: "Freeze card",
    });
    if (!reason) return;
    start(async () => {
      try {
        await adminFreezeCard(cardId, reason);
        toast.success("Card frozen");
      } catch (e: any) {
        toast.error(e?.message ?? "Failed");
      }
    });
  }

  async function revoke() {
    const reason = await askText({
      title: "System-side revoke",
      description: "Revocation is permanent. The customer will need to apply for a replacement.",
      label: "Reason",
      multiline: true,
      required: true,
      minLength: 3,
      confirmText: "Revoke card",
    });
    if (!reason) return;
    start(async () => {
      try {
        await adminRevokeCard(cardId, reason);
        toast.success("Card revoked");
      } catch (e: any) {
        toast.error(e?.message ?? "Failed");
      }
    });
  }

  if (isRevoked) return <span className="text-xs text-slate-400">—</span>;

  return (
    <>
      {dialog}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={pending || isFrozen} onClick={freeze}>Freeze</Button>
        <Button size="sm" variant="danger" disabled={pending} onClick={revoke}>Revoke</Button>
      </div>
    </>
  );
}

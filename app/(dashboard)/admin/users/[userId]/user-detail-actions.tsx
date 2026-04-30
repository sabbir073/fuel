"use client";

import * as React from "react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog";
import { disableUser, enableUser, resetUserPassword } from "@/lib/db/mutations";
import { toast } from "sonner";

export function UserDetailActions({ userId, status }: { userId: string; status: string }) {
  const [pending, start] = useTransition();
  const { askText, askConfirm, dialog } = useDialogs();

  async function toggleStatus() {
    const ok = await askConfirm({
      title: status === "active" ? "Disable user?" : "Enable user?",
      body: status === "active"
        ? "Disabled users cannot sign in. Their data is preserved."
        : "Re-enable this user so they can sign in again.",
      destructive: status === "active",
    });
    if (!ok) return;
    start(async () => {
      try {
        if (status === "active") await disableUser(userId);
        else await enableUser(userId);
        toast.success(status === "active" ? "User disabled" : "User enabled");
      } catch (e: any) {
        toast.error(e?.message ?? "Action failed");
      }
    });
  }

  async function reset() {
    const newPwd = await askText({
      title: "Reset password",
      description: "Set a new temporary password. Share it with the user securely.",
      label: "New password",
      placeholder: "Minimum 6 characters",
      required: true,
      minLength: 6,
      confirmText: "Reset password",
    });
    if (!newPwd) return;
    start(async () => {
      try {
        await resetUserPassword(userId, newPwd);
        toast.success("Password reset");
      } catch (e: any) {
        toast.error(e?.message ?? "Reset failed");
      }
    });
  }

  return (
    <>
      {dialog}
      <div className="grid gap-2 pt-3">
        <Button
          size="sm"
          variant={status === "active" ? "outline" : "primary"}
          onClick={toggleStatus}
          disabled={pending}
        >
          {status === "active" ? "Disable user" : "Enable user"}
        </Button>
        <Button size="sm" variant="outline" onClick={reset} disabled={pending}>
          Reset password
        </Button>
      </div>
    </>
  );
}

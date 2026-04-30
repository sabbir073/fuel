"use client";

import * as React from "react";
import { useTransition } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { changeMyPassword } from "@/lib/db/mutations";
import { toast } from "sonner";

const ERROR_MESSAGES: Record<string, string> = {
  CURRENT_PASSWORD_REQUIRED: "Enter your current password.",
  INCORRECT_CURRENT_PASSWORD: "Current password doesn't match — please try again.",
  NEW_PASSWORD_TOO_SHORT: "New password must be at least 6 characters.",
  NEW_PASSWORD_SAME_AS_OLD: "Pick a new password — same as the current one isn't allowed.",
};

export function PasswordForm() {
  const [pending, start] = useTransition();
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [show, setShow] = React.useState(false);

  function submit() {
    if (next !== confirm) {
      toast.error("New password and confirmation don't match.");
      return;
    }
    start(async () => {
      try {
        await changeMyPassword({ currentPassword: current, newPassword: next });
        toast.success("Password changed — use it next time you sign in.");
        setCurrent(""); setNext(""); setConfirm("");
      } catch (e: any) {
        const msg = e?.message ?? "Change failed";
        toast.error(ERROR_MESSAGES[msg] ?? msg);
      }
    });
  }

  const inputType = show ? "text" : "password";

  return (
    <div className="space-y-4">
      <div>
        <Label>Current password</Label>
        <div className="relative">
          <Input
            type={inputType}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            placeholder="••••••••"
            className="pr-10"
            autoComplete="current-password"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
            aria-label={show ? "Hide passwords" : "Show passwords"}
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      <div>
        <Label>New password</Label>
        <Input
          type={inputType}
          value={next}
          onChange={(e) => setNext(e.target.value)}
          placeholder="At least 6 characters"
          autoComplete="new-password"
        />
      </div>
      <div>
        <Label>Confirm new password</Label>
        <Input
          type={inputType}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Re-enter new password"
          autoComplete="new-password"
        />
      </div>
      <div className="flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800/60">
        <Button
          onClick={submit}
          disabled={pending || !current || !next || !confirm}
        >
          <KeyRound className="h-4 w-4" /> {pending ? "Changing…" : "Change password"}
        </Button>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import { useTransition } from "react";
import { ShieldCheck, Pencil, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { setUserQuotaOverride, clearUserQuotaOverride } from "@/lib/db/mutations";
import { toast } from "sonner";
import type { ResolvedQuota } from "@/lib/db/queries/quota";

export function QuotaOverrideCard({
  userId, currentOverrideL, currentOverrideReason, resolved,
}: {
  userId: string;
  currentOverrideL: number | null;
  currentOverrideReason: string | null;
  resolved: ResolvedQuota | null;
}) {
  const [pending, start] = useTransition();
  const { askConfirm, dialog: confirmDialog } = useDialogs();
  const [setOpen, setSetOpen] = React.useState(false);

  const isOverridden = currentOverrideL != null;

  async function clear() {
    const ok = await askConfirm({
      title: "Clear quota override?",
      body: "User will fall back to the computed quota (vehicles + approved purposes).",
      destructive: true,
      confirmText: "Clear override",
    });
    if (!ok) return;
    start(async () => {
      try {
        await clearUserQuotaOverride(userId);
        toast.success("Override cleared");
      } catch (e: any) {
        toast.error(e?.message ?? "Clear failed");
      }
    });
  }

  return (
    <>
      {confirmDialog}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Current effective quota */}
        <div className="rounded-md border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wide text-slate-500">Effective quota</span>
            <Badge tone={isOverridden ? "amber" : "brand"}>
              {isOverridden ? "Override active" : "Computed"}
            </Badge>
          </div>
          <div className="mt-2 text-3xl font-semibold">
            {resolved ? resolved.totalL : "—"}
            <span className="ml-1 text-base font-normal text-slate-500">L / month</span>
          </div>
          {resolved?.source.kind === "computed" && (
            <div className="mt-3 space-y-2 text-xs">
              {resolved.source.vehicles.length > 0 && (
                <div>
                  <div className="font-medium text-slate-500">Vehicles ({resolved.source.vehicles.length})</div>
                  {resolved.source.vehicles.map((v) => (
                    <div key={v.id} className="flex justify-between rounded bg-slate-50 px-2 py-1 dark:bg-slate-800/50">
                      <span className="capitalize">{v.type.replace("_", " ")} <span className="text-slate-400">{v.plate}</span></span>
                      <span className="font-medium">{v.allowanceL} L</span>
                    </div>
                  ))}
                </div>
              )}
              {resolved.source.purposes.length > 0 && (
                <div>
                  <div className="font-medium text-slate-500">Approved purposes ({resolved.source.purposes.length})</div>
                  {resolved.source.purposes.map((p) => (
                    <div key={p.id} className="flex justify-between rounded bg-slate-50 px-2 py-1 dark:bg-slate-800/50">
                      <span className="capitalize">{p.kind.replace("_", " ")}</span>
                      <span className="font-medium">{p.allowanceL} L</span>
                    </div>
                  ))}
                </div>
              )}
              {resolved.source.vehicles.length === 0 && resolved.source.purposes.length === 0 && (
                <div className="rounded-md border border-dashed border-slate-300 p-3 text-center text-slate-500 dark:border-slate-700">
                  No vehicles or approved purposes — user has no allowance unless an override is set.
                </div>
              )}
            </div>
          )}
          {resolved?.source.kind === "user_override" && (
            <div className="mt-2 text-xs text-amber-700 dark:text-amber-300">
              Reason: {resolved.source.reason ?? "—"}
            </div>
          )}
        </div>

        {/* Override controls */}
        <div className="rounded-md border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex items-start gap-2">
            <ShieldCheck className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <div className="font-medium">Per-user quota override</div>
              <div className="mt-1 text-xs text-slate-500">
                Setting an override makes that number the user's <span className="font-medium">final</span>
                monthly quota. Vehicle-type and approved-purpose rules are ignored while it is active.
                All changes are signed and audit-logged.
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setSetOpen(true)} disabled={pending}>
              <Pencil className="h-4 w-4" /> {isOverridden ? "Update override" : "Set override"}
            </Button>
            {isOverridden && (
              <Button size="sm" variant="outline" onClick={clear} disabled={pending}>
                <RotateCcw className="h-4 w-4" /> Clear override
              </Button>
            )}
          </div>

          {isOverridden && (
            <div className="mt-3 rounded bg-amber-50 px-3 py-2 text-xs dark:bg-amber-950/30">
              <div><span className="font-semibold">Current override:</span> {currentOverrideL} L / month</div>
              {currentOverrideReason && <div className="mt-1 text-slate-600 dark:text-slate-300">Reason: {currentOverrideReason}</div>}
            </div>
          )}
        </div>
      </div>

      {setOpen && (
        <SetOverrideDialog
          userId={userId}
          initial={currentOverrideL ?? 0}
          onClose={() => setSetOpen(false)}
        />
      )}
    </>
  );
}

function SetOverrideDialog({
  userId, initial, onClose,
}: { userId: string; initial: number; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [litres, setLitres] = React.useState<number>(initial);
  const [reason, setReason] = React.useState("");

  function submit() {
    if (!Number.isFinite(litres) || litres < 0) {
      toast.error("Enter a valid litre amount");
      return;
    }
    if (reason.trim().length < 5) {
      toast.error("Reason must be at least 5 characters");
      return;
    }
    start(async () => {
      try {
        await setUserQuotaOverride({ userId, litres, reason });
        toast.success("Override saved");
        onClose();
      } catch (e: any) {
        toast.error(e?.message ?? "Save failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={initial > 0 ? "Update quota override" : "Set quota override"}
      description="This becomes the user's FINAL monthly quota until cleared."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Saving…" : "Save override"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label>Monthly quota (litres)</Label>
          <Input
            type="number"
            min={0}
            value={litres}
            onChange={(e) => setLitres(parseInt(e.target.value || "0", 10))}
            autoFocus
          />
          <div className="mt-1 text-xs text-slate-500">Set 0 to fully suspend the user from refuels.</div>
        </div>
        <div>
          <Label>Reason (audit-logged)</Label>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Approved by Energy Division memo 2026/04/137 for inter-district medical transport."
          />
        </div>
      </div>
    </Dialog>
  );
}

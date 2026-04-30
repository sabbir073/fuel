"use client";

import * as React from "react";
import { useTransition } from "react";
import { Trash2, Plus, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { addPurpose, removePurpose } from "@/lib/db/mutations";
import { timeAgo } from "@/lib/utils";
import { toast } from "sonner";

type Purpose = {
  id: string;
  kind: string;
  status: string;
  allowanceL: number;
  refDocUrl: string | null;
  createdAt: Date;
  approvedAt: Date | null;
  rejectionReason: string | null;
};

type PurposeKind = "irrigation" | "fishing" | "generator" | "household_cooking";

const KIND_LABEL: Record<string, string> = {
  irrigation: "Irrigation",
  fishing: "Fishing boat",
  generator: "Generator",
  household_cooking: "Household cooking",
};

export function PurposesPanel({
  purposes, purposeFormulas,
}: {
  purposes: Purpose[];
  purposeFormulas: Record<string, string>;
}) {
  const [pending, start] = useTransition();
  const { askConfirm, dialog } = useDialogs();
  const [addOpen, setAddOpen] = React.useState(false);

  async function remove(p: Purpose) {
    const ok = await askConfirm({
      title: `Withdraw ${KIND_LABEL[p.kind] ?? p.kind} application?`,
      body: "Only pending or rejected applications can be withdrawn. Approved purposes need an officer.",
      destructive: true,
      confirmText: "Withdraw",
    });
    if (!ok) return;
    start(async () => {
      try {
        await removePurpose(p.id);
        toast.success("Purpose withdrawn");
      } catch (e: any) {
        const msg = e?.message ?? "Remove failed";
        if (msg === "CANNOT_REMOVE_APPROVED_USE_OFFICER") {
          toast.error("Approved purposes can't be withdrawn — contact your local UAO/UFO.");
        } else {
          toast.error(msg);
        }
      }
    });
  }

  return (
    <>
      {dialog}

      {purposes.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700">
          No fuel purposes registered.
        </div>
      ) : (
        <div className="space-y-2">
          {purposes.map((p) => (
            <div key={p.id} className="rounded-md border border-slate-200 px-3 py-2 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    <Sprout className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-medium">{KIND_LABEL[p.kind] ?? p.kind}</div>
                    <div className="text-xs text-slate-500">
                      Applied {timeAgo(p.createdAt)}
                      {p.approvedAt && <> · approved {timeAgo(p.approvedAt)}</>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="brand">{p.allowanceL} L/mo</Badge>
                  <Badge tone={
                    p.status === "approved" ? "green"
                    : p.status === "rejected" ? "red"
                    : p.status === "expired" ? "slate"
                    : "amber"
                  }>{p.status}</Badge>
                  {p.status !== "approved" && (
                    <Button size="sm" variant="outline" onClick={() => remove(p)} disabled={pending}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
              {p.rejectionReason && (
                <div className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
                  Rejected: {p.rejectionReason}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={() => setAddOpen(true)} disabled={pending}>
          <Plus className="h-4 w-4" /> Apply for a purpose
        </Button>
      </div>

      {addOpen && (
        <AddPurposeDialog
          purposeFormulas={purposeFormulas}
          onClose={() => setAddOpen(false)}
        />
      )}
    </>
  );
}

function AddPurposeDialog({
  purposeFormulas, onClose,
}: { purposeFormulas: Record<string, string>; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState({
    kind: "irrigation" as PurposeKind,
    allowanceL: 60,
    refDocUrl: "",
    notes: "",
  });

  function submit() {
    if (!form.allowanceL || form.allowanceL <= 0) {
      toast.error("Estimated monthly allowance must be greater than zero.");
      return;
    }
    start(async () => {
      try {
        await addPurpose({
          kind: form.kind,
          refDocUrl: form.refDocUrl.trim() || null,
          estimatedAllowanceL: form.allowanceL,
          notes: form.notes.trim() || undefined,
        });
        toast.success("Application submitted · awaiting officer approval");
        onClose();
      } catch (e: any) {
        toast.error(e?.message ?? "Apply failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Apply for a fuel purpose"
      description="Your local UAO (agriculture) or UFO (fisheries) officer will review and approve. Allowance activates after approval."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Submitting…" : "Submit application"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label>Purpose</Label>
          <Select
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value as PurposeKind })}
          >
            {(Object.keys(KIND_LABEL) as PurposeKind[]).map((k) => (
              <option key={k} value={k}>{KIND_LABEL[k]}</option>
            ))}
          </Select>
          {purposeFormulas[form.kind] && (
            <div className="mt-1 text-xs text-slate-500">Guidance: {purposeFormulas[form.kind]}</div>
          )}
        </div>
        <div>
          <Label>Estimated monthly allowance (L)</Label>
          <Input
            type="number" min={1}
            value={form.allowanceL}
            onChange={(e) => setForm({ ...form, allowanceL: parseInt(e.target.value || "0", 10) })}
          />
        </div>
        <div>
          <Label>Reference document URL (optional)</Label>
          <Input
            value={form.refDocUrl}
            onChange={(e) => setForm({ ...form, refDocUrl: e.target.value })}
            placeholder="Land deed / boat licence / NOC"
          />
        </div>
        <div>
          <Label>Notes (optional)</Label>
          <Textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Anything the officer should know"
          />
        </div>
      </div>
    </Dialog>
  );
}

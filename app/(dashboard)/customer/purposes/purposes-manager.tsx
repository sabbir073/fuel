"use client";

import * as React from "react";
import { useTransition } from "react";
import { Plus, Trash2, Sprout, Fish, Zap, Flame, FileText, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { addPurpose, removePurpose } from "@/lib/db/mutations";
import { toast } from "sonner";

type PurposeKind = "irrigation" | "fishing" | "generator" | "household_cooking";

type Purpose = {
  id: string;
  kind: string;
  status: string;
  allowanceL: number;
  refDocUrl: string | null;
  rejectionReason: string | null;
  // Pre-formatted on the server to avoid hydration mismatches.
  createdAtLabel: string;
  approvedAtLabel: string | null;
  validFromLabel: string | null;
  validToLabel: string | null;
};

const KIND_LABEL: Record<string, string> = {
  irrigation: "Irrigation",
  fishing: "Fishing boat",
  generator: "Generator",
  household_cooking: "Household cooking",
};

const KIND_ICON: Record<string, any> = {
  irrigation: Sprout,
  fishing: Fish,
  generator: Zap,
  household_cooking: Flame,
};

const SUGGESTED_ALLOWANCE: Record<PurposeKind, number> = {
  irrigation: 60,
  fishing: 120,
  generator: 80,
  household_cooking: 5,
};

export function PurposesManager({
  purposes, purposeFormulas,
}: {
  purposes: Purpose[];
  purposeFormulas: Record<string, string>;
}) {
  const [pending, start] = useTransition();
  const { askConfirm, dialog: confirmDialog } = useDialogs();
  const [addOpen, setAddOpen] = React.useState(false);

  async function withdraw(p: Purpose) {
    const ok = await askConfirm({
      title: `Withdraw ${KIND_LABEL[p.kind] ?? p.kind} application?`,
      body: "Pending or rejected applications can be withdrawn. Approved purposes can only be revoked by an officer.",
      destructive: true,
      confirmText: "Withdraw",
    });
    if (!ok) return;
    start(async () => {
      try {
        await removePurpose(p.id);
        toast.success("Application withdrawn");
      } catch (e: any) {
        const msg = e?.message ?? "Withdraw failed";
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
      {confirmDialog}

      {purposes.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700">
          No purpose applications yet. Click <span className="font-medium">New application</span> below to apply.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {purposes.map((p) => {
            const Icon = KIND_ICON[p.kind] ?? Sprout;
            const tone =
              p.status === "approved" ? "green"
              : p.status === "rejected" ? "red"
              : p.status === "expired" ? "slate"
              : "amber";
            return (
              <div key={p.id} className="rounded-md border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{KIND_LABEL[p.kind] ?? p.kind}</span>
                      <Badge tone={tone}>{p.status}</Badge>
                      <Badge tone="brand">{p.allowanceL} L/mo</Badge>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Applied {p.createdAtLabel}
                      {p.approvedAtLabel && <> · approved {p.approvedAtLabel}</>}
                    </div>
                    {p.validFromLabel && p.validToLabel && (
                      <div className="mt-1 text-xs text-slate-500">
                        Valid {p.validFromLabel} → {p.validToLabel}
                      </div>
                    )}
                    {p.refDocUrl && (
                      <a
                        href={p.refDocUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs text-brand-600 hover:underline"
                      >
                        <FileText className="h-3 w-3" />
                        {p.refDocUrl.length > 40 ? p.refDocUrl.slice(0, 40) + "…" : p.refDocUrl}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {p.rejectionReason && (
                      <div className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
                        Rejected: {p.rejectionReason}
                      </div>
                    )}
                  </div>
                  {p.status !== "approved" && (
                    <Button size="sm" variant="outline" onClick={() => withdraw(p)} disabled={pending}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Button onClick={() => setAddOpen(true)} disabled={pending}>
          <Plus className="h-4 w-4" /> New application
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
    allowanceL: SUGGESTED_ALLOWANCE.irrigation,
    refDocUrl: "",
    notes: "",
  });

  function setKind(k: PurposeKind) {
    setForm((f) => ({ ...f, kind: k, allowanceL: SUGGESTED_ALLOWANCE[k] }));
  }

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
      description="Your local UAO (agriculture) or UFO (fisheries) officer reviews and approves. The allowance activates on your card after approval — until then it's pending."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Submitting…" : "Submit application"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Visual kind picker */}
        <div>
          <Label>Purpose</Label>
          <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(KIND_LABEL) as PurposeKind[]).map((k) => {
              const Icon = KIND_ICON[k];
              const active = form.kind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`flex flex-col items-center gap-1 rounded-md border px-3 py-3 text-xs transition-colors ${
                    active
                      ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200 dark:bg-brand-900/30 dark:ring-brand-900/40"
                      : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? "text-brand-600 dark:text-brand-300" : "text-slate-400"}`} />
                  <span className={active ? "font-medium" : ""}>{KIND_LABEL[k]}</span>
                </button>
              );
            })}
          </div>
          {purposeFormulas[form.kind] && (
            <div className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/40 dark:text-slate-400">
              Guidance: {purposeFormulas[form.kind]}
            </div>
          )}
        </div>

        <div>
          <Label>Estimated monthly allowance (L)</Label>
          <Input
            type="number" min={1}
            value={form.allowanceL}
            onChange={(e) => setForm({ ...form, allowanceL: parseInt(e.target.value || "0", 10) })}
          />
          <div className="mt-1 text-xs text-slate-500">
            The officer can adjust this on approval based on your supporting documents.
          </div>
        </div>

        <div>
          <Label>Reference document URL (optional)</Label>
          <Input
            value={form.refDocUrl}
            onChange={(e) => setForm({ ...form, refDocUrl: e.target.value })}
            placeholder="Link to land deed / boat licence / NOC photo"
          />
          <div className="mt-1 text-xs text-slate-500">
            A link helps the officer verify faster. Skip if you'll bring physical documents to the office.
          </div>
        </div>

        <div>
          <Label>Notes (optional)</Label>
          <Textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Anything the officer should know — acreage, boat capacity, generator kW, etc."
          />
        </div>
      </div>
    </Dialog>
  );
}

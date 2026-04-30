"use client";

import * as React from "react";
import Link from "next/link";
import { useTransition } from "react";
import {
  Check, X, Sprout, FileText, MapPin, Phone, Mail, Calendar, IdCard,
  ChevronDown, ChevronUp, ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { approvePurpose, rejectPurpose } from "@/lib/db/mutations";
import { timeAgo } from "@/lib/utils";
import { toast } from "sonner";

type Status = "pending" | "approved" | "rejected" | "expired";

type Item = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string | null;
  userPhone: string | null;
  nidLast4: string | null;
  addressDistrict: string | null;
  addressUpazila: string | null;
  kind: string;
  status: string;
  allowanceL: number;
  refDocUrl: string | null;
  rejectionReason: string | null;
  createdAt: Date;
  approvedAt: Date | null;
  validFrom: Date | null;
  validTo: Date | null;
  approverName: string | null;
};

const KIND_LABEL: Record<string, string> = {
  irrigation: "Irrigation",
  fishing: "Fishing boat",
  generator: "Generator",
  household_cooking: "Household cooking",
};

const TONE: Record<string, "amber" | "green" | "red" | "slate"> = {
  pending: "amber",
  approved: "green",
  rejected: "red",
  expired: "slate",
};

export function ApprovalManager({
  items, currentStatus, page, perPage, totalPages, totalCount, fromRow, toRow, qs,
}: {
  items: Item[];
  currentStatus: Status;
  page: number;
  perPage: number;
  totalPages: number;
  totalCount: number;
  fromRow: number;
  toRow: number;
  qs: { status?: string; q?: string; page?: string; per?: string };
}) {
  const [pending, start] = useTransition();
  const { dialog: confirmDialog } = useDialogs();
  const [approveTarget, setApproveTarget] = React.useState<Item | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<Item | null>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);

  function buildPageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (qs.status) params.set("status", qs.status);
    if (qs.q) params.set("q", qs.q);
    if (qs.per) params.set("per", qs.per);
    if (targetPage > 1) params.set("page", String(targetPage));
    const s = params.toString();
    return s ? `/admin/approvals?${s}` : "/admin/approvals";
  }

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500 dark:border-slate-700">
        No {currentStatus} applications.
      </div>
    );
  }

  return (
    <>
      {confirmDialog}

      <div className="space-y-3">
        {items.map((p) => {
          const expanded = openId === p.id;
          return (
            <div key={p.id} className="rounded-md border border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-start justify-between gap-3 p-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    <Sprout className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/users/${p.userId}`}
                        className="font-semibold hover:text-brand-600"
                      >
                        {p.userName}
                      </Link>
                      <Badge tone="brand">{KIND_LABEL[p.kind] ?? p.kind}</Badge>
                      <Badge tone={TONE[p.status]}>{p.status}</Badge>
                      <Badge tone="slate">{p.allowanceL} L/mo</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                      {p.userEmail && <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {p.userEmail}</span>}
                      {p.userPhone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {p.userPhone}</span>}
                      {p.nidLast4 && <span className="inline-flex items-center gap-1"><IdCard className="h-3 w-3" /> NID •••• {p.nidLast4}</span>}
                      {(p.addressDistrict || p.addressUpazila) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {[p.addressUpazila, p.addressDistrict].filter(Boolean).join(", ")}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" /> Applied {timeAgo(p.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setOpenId(expanded ? null : p.id)}>
                    {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    {expanded ? "Less" : "Review"}
                  </Button>
                  {p.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => setApproveTarget(p)}
                        disabled={pending}
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setRejectTarget(p)}
                        disabled={pending}
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {expanded && (
                <div className="grid gap-3 border-t border-slate-100 px-3 py-3 text-sm md:grid-cols-2 dark:border-slate-800/60">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Reference document</div>
                    {p.refDocUrl ? (
                      <a
                        href={p.refDocUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-brand-600 hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {p.refDocUrl}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : <div className="mt-1 text-slate-400">— not provided —</div>}
                  </div>
                  {p.status === "approved" && (
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Decision</div>
                      <div className="mt-1 text-xs">
                        Approved {p.approvedAt ? timeAgo(p.approvedAt) : "—"}
                        {p.approverName && <> by <span className="font-medium">{p.approverName}</span></>}
                      </div>
                      {p.validFrom && p.validTo && (
                        <div className="text-xs text-slate-500">
                          Valid {new Date(p.validFrom).toLocaleDateString()} → {new Date(p.validTo).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  )}
                  {p.status === "rejected" && p.rejectionReason && (
                    <div className="md:col-span-2">
                      <div className="text-xs font-semibold uppercase tracking-wide text-red-600">Rejection reason</div>
                      <div className="mt-1 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-300">
                        {p.rejectionReason}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          perPage={perPage}
          fromRow={fromRow}
          toRow={toRow}
          totalCount={totalCount}
          buildHref={buildPageHref}
        />
      )}

      {approveTarget && (
        <ApproveDialog
          item={approveTarget}
          onClose={() => setApproveTarget(null)}
        />
      )}
      {rejectTarget && (
        <RejectDialog
          item={rejectTarget}
          onClose={() => setRejectTarget(null)}
        />
      )}
    </>
  );
}

function ApproveDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [allowance, setAllowance] = React.useState(item.allowanceL);
  const today = new Date();
  const sixMonths = new Date(today); sixMonths.setMonth(sixMonths.getMonth() + 6);
  const [validFrom, setValidFrom] = React.useState(today.toISOString().slice(0, 10));
  const [validTo, setValidTo] = React.useState(sixMonths.toISOString().slice(0, 10));

  function submit() {
    if (allowance <= 0) { toast.error("Allowance must be > 0"); return; }
    start(async () => {
      try {
        await approvePurpose(item.id, allowance, new Date(validFrom), new Date(validTo));
        toast.success("Purpose approved");
        onClose();
      } catch (e: any) {
        toast.error(e?.message ?? "Approval failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Approve ${KIND_LABEL[item.kind] ?? item.kind} for ${item.userName}`}
      description="Set the official monthly allowance and validity window. The user's effective quota updates immediately on save."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Approving…" : "Approve"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3 text-xs dark:bg-slate-800/40">
          <div><span className="text-slate-500">Applicant requested:</span> <span className="font-medium">{item.allowanceL} L / month</span></div>
          {item.refDocUrl && (
            <div className="mt-1">
              <span className="text-slate-500">Reference doc:</span>{" "}
              <a href={item.refDocUrl} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">{item.refDocUrl}</a>
            </div>
          )}
        </div>
        <div>
          <Label>Approved allowance (L/month)</Label>
          <Input
            type="number" min={1}
            value={allowance}
            onChange={(e) => setAllowance(parseInt(e.target.value || "0", 10))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Valid from</Label>
            <Input type="date" value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
          </div>
          <div>
            <Label>Valid to</Label>
            <Input type="date" value={validTo} onChange={(e) => setValidTo(e.target.value)} />
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function RejectDialog({ item, onClose }: { item: Item; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [reason, setReason] = React.useState("");

  function submit() {
    if (reason.trim().length < 5) {
      toast.error("Provide a clear reason (≥ 5 characters) — the applicant will see it.");
      return;
    }
    start(async () => {
      try {
        await rejectPurpose(item.id, reason.trim());
        toast.success("Application rejected");
        onClose();
      } catch (e: any) {
        toast.error(e?.message ?? "Rejection failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Reject ${KIND_LABEL[item.kind] ?? item.kind} application`}
      description="The applicant sees this reason on their account page. Be specific so they can correct and re-apply."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button variant="danger" onClick={submit} disabled={pending}>{pending ? "Rejecting…" : "Reject"}</Button>
        </>
      }
    >
      <div>
        <Label>Reason</Label>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Land deed shows the parcel is < 0.5 acre; threshold is 1 acre per the 2026 policy."
          autoFocus
        />
      </div>
    </Dialog>
  );
}

function Pagination({
  page, totalPages, perPage, fromRow, toRow, totalCount, buildHref,
}: {
  page: number; totalPages: number; perPage: number;
  fromRow: number; toRow: number; totalCount: number;
  buildHref: (page: number) => string;
}) {
  const pageNums: (number | "…")[] = [];
  const window = 1;
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || (p >= page - window && p <= page + window)) {
      pageNums.push(p);
    } else if (pageNums[pageNums.length - 1] !== "…") {
      pageNums.push("…");
    }
  }
  const pageBtn = "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-xs font-medium transition-colors";
  const inactive = "border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800";
  const active = "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200";
  const disabled = "border-slate-200 text-slate-300 cursor-not-allowed dark:border-slate-800 dark:text-slate-600";
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800/60">
      <div className="text-xs text-slate-500">
        Showing <span className="font-medium">{fromRow.toLocaleString()}</span>–
        <span className="font-medium">{toRow.toLocaleString()}</span> of{" "}
        <span className="font-medium">{totalCount.toLocaleString()}</span> · {perPage}/page
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {page > 1 ? (
          <Link href={buildHref(page - 1)} className={`${pageBtn} ${inactive}`}>‹ Prev</Link>
        ) : <span className={`${pageBtn} ${disabled}`}>‹ Prev</span>}
        {pageNums.map((p, i) =>
          p === "…" ? <span key={`gap-${i}`} className="px-2 text-xs text-slate-400">…</span>
          : p === page ? <span key={p} className={`${pageBtn} ${active}`}>{p}</span>
          : <Link key={p} href={buildHref(p)} className={`${pageBtn} ${inactive}`}>{p}</Link>,
        )}
        {page < totalPages ? (
          <Link href={buildHref(page + 1)} className={`${pageBtn} ${inactive}`}>Next ›</Link>
        ) : <span className={`${pageBtn} ${disabled}`}>Next ›</span>}
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import { useTransition } from "react";
import { Check, X, Eye, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Dialog } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { approvePurpose, rejectPurpose } from "@/lib/db/mutations";
import { timeAgo } from "@/lib/utils";
import { toast } from "sonner";

type Item = {
  id: string;
  userName: string;
  kind: string;
  allowanceL: number;
  refDocUrl: string;
  createdAt: string;
};

export function ApprovalQueue({ items: initial }: { items: Item[] }) {
  const [items, setItems] = React.useState(initial);
  const [pending, start] = useTransition();
  const [approveTarget, setApproveTarget] = React.useState<Item | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<Item | null>(null);

  return (
    <>
      <Table>
        <Thead><Tr><Th>Applicant</Th><Th>Purpose</Th><Th>Allowance</Th><Th>Doc ref</Th><Th>Submitted</Th><Th></Th></Tr></Thead>
        <Tbody>
          {items.map((p) => (
            <Tr key={p.id}>
              <Td><div className="font-medium">{p.userName}</div></Td>
              <Td><Badge tone="brand">{p.kind.replace("_", " ")}</Badge></Td>
              <Td>{p.allowanceL} L/mo</Td>
              <Td className="font-mono text-xs">
                {p.refDocUrl ? (
                  <a href={p.refDocUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 hover:underline">
                    {p.refDocUrl.length > 30 ? p.refDocUrl.slice(0, 30) + "…" : p.refDocUrl}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : <span className="text-slate-400">—</span>}
              </Td>
              <Td className="text-xs text-slate-500">{timeAgo(p.createdAt)}</Td>
              <Td>
                <div className="flex gap-2">
                  <Button size="sm" variant="primary" disabled={pending} onClick={() => setApproveTarget(p)}>
                    <Check className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button size="sm" variant="danger" disabled={pending} onClick={() => setRejectTarget(p)}>
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </Td>
            </Tr>
          ))}
          {items.length === 0 && (
            <Tr><Td colSpan={6} className="text-center text-xs text-slate-500">No pending applications.</Td></Tr>
          )}
        </Tbody>
      </Table>

      {approveTarget && (
        <ApproveDialog
          item={approveTarget}
          onClose={() => setApproveTarget(null)}
          onApproved={() => {
            const id = approveTarget.id;
            setItems((arr) => arr.filter((a) => a.id !== id));
            setApproveTarget(null);
          }}
        />
      )}
      {rejectTarget && (
        <RejectDialog
          item={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onRejected={() => {
            const id = rejectTarget.id;
            setItems((arr) => arr.filter((a) => a.id !== id));
            setRejectTarget(null);
          }}
        />
      )}
    </>
  );
}

function ApproveDialog({
  item, onClose, onApproved,
}: { item: Item; onClose: () => void; onApproved: () => void }) {
  const [pending, start] = useTransition();
  const [allowance, setAllowance] = React.useState(item.allowanceL);
  const today = new Date();
  const six = new Date(today); six.setMonth(six.getMonth() + 6);
  const [validFrom, setValidFrom] = React.useState(today.toISOString().slice(0, 10));
  const [validTo, setValidTo] = React.useState(six.toISOString().slice(0, 10));

  function submit() {
    if (allowance <= 0) { toast.error("Allowance must be > 0"); return; }
    start(async () => {
      try {
        await approvePurpose(item.id, allowance, new Date(validFrom), new Date(validTo));
        toast.success("Approved");
        onApproved();
      } catch (e: any) {
        toast.error(e?.message ?? "Approval failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Approve ${item.kind.replace("_", " ")} for ${item.userName}`}
      description="Set the official monthly allowance and validity window."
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

function RejectDialog({
  item, onClose, onRejected,
}: { item: Item; onClose: () => void; onRejected: () => void }) {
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
        toast.success("Rejected");
        onRejected();
      } catch (e: any) {
        toast.error(e?.message ?? "Rejection failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Reject ${item.kind.replace("_", " ")} application`}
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

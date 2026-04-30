"use client";

import * as React from "react";
import { useTransition } from "react";
import { Plus, Trash2, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Label, Select } from "@/components/ui/input";
import { ScopePicker, type Scope } from "@/components/admin/scope-picker";
import { assignUserRole, removeUserRole, updateUserScope } from "@/lib/db/mutations";
import { toast } from "sonner";

type RoleOpt = { id: string; code: string; name: string; scopeType: string };
type EntityOpt = { id: string; label: string };

type Assignment = {
  id: string;
  roleCode: string;
  roleName: string;
  scopeType: string;
  scopeDistrict: string | null;
  scopeUpazila: string | null;
  scopePumpId: string | null;
  scopeDepotId: string | null;
  grantedAt: Date;
  expiresAt: Date | null;
};

export function AssignmentsList({
  userId, assignments, roles, pumps, depots,
}: {
  userId: string;
  assignments: Assignment[];
  roles: RoleOpt[];
  pumps: EntityOpt[];
  depots: EntityOpt[];
}) {
  const [pending, start] = useTransition();
  const { askConfirm, dialog: confirmDialog } = useDialogs();

  const [assignOpen, setAssignOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<Assignment | null>(null);

  async function remove(a: Assignment) {
    const ok = await askConfirm({
      title: `Remove ${a.roleName}?`,
      body: "The user loses this role and its working area immediately.",
      destructive: true,
      confirmText: "Remove role",
    });
    if (!ok) return;
    start(async () => {
      try {
        await removeUserRole(a.id);
        toast.success("Role removed");
      } catch (e: any) {
        toast.error(e?.message ?? "Remove failed");
      }
    });
  }

  function pumpLabel(id: string | null) {
    if (!id) return null;
    return pumps.find((p) => p.id === id)?.label ?? id.slice(0, 8) + "…";
  }
  function depotLabel(id: string | null) {
    if (!id) return null;
    return depots.find((d) => d.id === id)?.label ?? id.slice(0, 8) + "…";
  }

  return (
    <>
      {confirmDialog}

      <div className="space-y-2">
        {assignments.length === 0 && (
          <div className="rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700">
            No roles assigned yet. Click <span className="font-medium">Assign role</span> to grant access.
          </div>
        )}
        {assignments.map((a) => (
          <div
            key={a.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2.5 dark:border-slate-800"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">{a.roleName}</Badge>
              <span className="text-xs uppercase tracking-wider text-slate-400">{a.scopeType}</span>
              <ScopeBadges
                a={a}
                pumpLabel={pumpLabel(a.scopePumpId)}
                depotLabel={depotLabel(a.scopeDepotId)}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setEditTarget(a)} disabled={pending}>
                <MapPin className="h-3.5 w-3.5" /> Edit scope
              </Button>
              <Button size="sm" variant="outline" onClick={() => remove(a)} disabled={pending}>
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </Button>
            </div>
          </div>
        ))}

        <div className="pt-2">
          <Button size="sm" onClick={() => setAssignOpen(true)} disabled={pending}>
            <Plus className="h-4 w-4" /> Assign role
          </Button>
        </div>
      </div>

      {assignOpen && (
        <AssignRoleDialog
          userId={userId}
          existingCodes={assignments.map((a) => a.roleCode)}
          roles={roles}
          pumps={pumps}
          depots={depots}
          onClose={() => setAssignOpen(false)}
        />
      )}
      {editTarget && (
        <EditScopeDialog
          assignment={editTarget}
          pumps={pumps}
          depots={depots}
          onClose={() => setEditTarget(null)}
        />
      )}
    </>
  );
}

function ScopeBadges({
  a, pumpLabel, depotLabel,
}: { a: Assignment; pumpLabel: string | null; depotLabel: string | null }) {
  const parts: string[] = [];
  if (a.scopeDistrict) parts.push(a.scopeDistrict);
  if (a.scopeUpazila) parts.push(a.scopeUpazila);
  if (pumpLabel) parts.push(pumpLabel);
  if (depotLabel) parts.push(depotLabel);
  if (parts.length === 0) {
    return <span className="text-xs text-slate-400">no scope</span>;
  }
  return (
    <span className="flex flex-wrap gap-1">
      {parts.map((p, i) => (
        <Badge key={i} tone="slate">{p}</Badge>
      ))}
    </span>
  );
}

function AssignRoleDialog({
  userId, existingCodes, roles, pumps, depots, onClose,
}: {
  userId: string;
  existingCodes: string[];
  roles: RoleOpt[];
  pumps: EntityOpt[];
  depots: EntityOpt[];
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [roleCode, setRoleCode] = React.useState("");
  const [scope, setScope] = React.useState<Scope>({});
  const selected = roles.find((r) => r.code === roleCode);
  const scopeType = selected?.scopeType ?? "national";

  React.useEffect(() => { setScope({}); }, [roleCode]);

  function submit() {
    if (!roleCode) {
      toast.error("Pick a role first");
      return;
    }
    start(async () => {
      try {
        await assignUserRole({ userId, roleCode, scope });
        toast.success("Role assigned");
        onClose();
      } catch (e: any) {
        toast.error(e?.message ?? "Assign failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Assign role"
      description="Grant a new role and pick its working area."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Assigning…" : "Assign"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label>Role</Label>
          <Select value={roleCode} onChange={(e) => setRoleCode(e.target.value)}>
            <option value="">— Select a role —</option>
            {roles.map((r) => (
              <option key={r.id} value={r.code} disabled={existingCodes.includes(r.code)}>
                {r.name} {existingCodes.includes(r.code) ? "(already assigned)" : ""}
              </option>
            ))}
          </Select>
          {selected && (
            <div className="mt-1 text-xs text-slate-500">
              Scope: <span className="font-medium">{selected.scopeType}</span>
            </div>
          )}
        </div>

        {roleCode && (
          <ScopePicker
            scopeType={scopeType}
            value={scope}
            onChange={setScope}
            pumps={pumps}
            depots={depots}
          />
        )}
      </div>
    </Dialog>
  );
}

function EditScopeDialog({
  assignment, pumps, depots, onClose,
}: {
  assignment: Assignment;
  pumps: EntityOpt[];
  depots: EntityOpt[];
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [scope, setScope] = React.useState<Scope>({
    district: assignment.scopeDistrict,
    upazila: assignment.scopeUpazila,
    pumpId: assignment.scopePumpId,
    depotId: assignment.scopeDepotId,
  });

  function submit() {
    start(async () => {
      try {
        await updateUserScope({ userRoleId: assignment.id, scope });
        toast.success("Scope updated");
        onClose();
      } catch (e: any) {
        toast.error(e?.message ?? "Update failed");
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Edit scope — ${assignment.roleName}`}
      description="Update the working area for this role assignment."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
        </>
      }
    >
      <ScopePicker
        scopeType={assignment.scopeType}
        value={scope}
        onChange={setScope}
        pumps={pumps}
        depots={depots}
      />
    </Dialog>
  );
}

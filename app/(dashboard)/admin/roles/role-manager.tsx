"use client";

import * as React from "react";
import { useTransition } from "react";
import {
  Save, Plus, Copy, Archive, ArchiveRestore, Trash2, RefreshCw,
  Search, ShieldCheck, AlertTriangle,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import {
  setRolePermissions,
  createRole, updateRoleMetadata, cloneRole,
  archiveRole, unarchiveRole, deleteRole,
  syncPermissionsCatalogue,
} from "@/lib/db/mutations";
import { toast } from "sonner";

type Role = {
  id: string;
  code: string;
  name: string;
  scopeType: string;
  description: string | null;
  archivedAt: Date | string | null;
  isBuiltIn: boolean;
  userCount: number;
};

type Permission = {
  id: string;
  code: string;
  resource: string;
  action: string;
  description: string;
  category: string;
};

const SCOPE_TYPES = [
  { value: "national", label: "National" },
  { value: "regional", label: "Regional" },
  { value: "district", label: "District" },
  { value: "upazila", label: "Upazila" },
  { value: "pump", label: "Pump (entity)" },
  { value: "depot", label: "Depot (entity)" },
  { value: "entity", label: "Entity (generic)" },
] as const;

export function RoleManager({
  roles, permissions, rolePermissionMap, categories, missingCatalogueCount,
}: {
  roles: Role[];
  permissions: Permission[];
  rolePermissionMap: Record<string, string[]>;
  categories: readonly string[];
  missingCatalogueCount: number;
}) {
  const [pending, start] = useTransition();
  const { askConfirm, askText, dialog } = useDialogs();
  const [activeId, setActiveId] = React.useState<string | undefined>(
    roles.find((r) => !r.archivedAt)?.id ?? roles[0]?.id,
  );
  const [perms, setPerms] = React.useState<Set<string>>(new Set(rolePermissionMap[activeId ?? ""] ?? []));
  const [reason, setReason] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [showArchived, setShowArchived] = React.useState(false);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<Role | null>(null);

  React.useEffect(() => {
    if (activeId) setPerms(new Set(rolePermissionMap[activeId] ?? []));
  }, [activeId, rolePermissionMap]);

  const activeRole = roles.find((r) => r.id === activeId);

  // Group permissions by category
  const permsByCategory = React.useMemo(() => {
    const map: Record<string, Permission[]> = {};
    for (const p of permissions) (map[p.category] ??= []).push(p);
    for (const list of Object.values(map)) {
      list.sort((a, b) => a.code.localeCompare(b.code));
    }
    return map;
  }, [permissions]);

  // Filter the role list
  const filteredRoles = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return roles.filter((r) => {
      if (!showArchived && r.archivedAt) return false;
      if (!q) return true;
      return r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q);
    });
  }, [roles, search, showArchived]);

  function togglePerm(pid: string) {
    setPerms((set) => {
      const next = new Set(set);
      if (next.has(pid)) next.delete(pid); else next.add(pid);
      return next;
    });
  }

  function toggleCategory(cat: string) {
    const list = permsByCategory[cat] ?? [];
    const allOn = list.every((p) => perms.has(p.id));
    setPerms((set) => {
      const next = new Set(set);
      for (const p of list) {
        if (allOn) next.delete(p.id);
        else next.add(p.id);
      }
      return next;
    });
  }

  function savePermissions() {
    if (!activeId || !activeRole) return;
    if (reason.trim().length < 5) { toast.error("Provide a reason (≥ 5 chars) for this change."); return; }
    start(async () => {
      try {
        await setRolePermissions(activeId, Array.from(perms), reason.trim());
        toast.success(`${activeRole.name} permissions saved.`);
        setReason("");
      } catch (e: any) {
        toast.error(e?.message ?? "Save failed");
      }
    });
  }

  async function syncCatalogue() {
    start(async () => {
      try {
        const r = await syncPermissionsCatalogue();
        toast.success(`Synced — ${r.inserted} added, ${r.updated} updated, ${r.total} total.`);
      } catch (e: any) {
        toast.error(e?.message ?? "Sync failed");
      }
    });
  }

  async function clone(r: Role) {
    const newCode = await askText({
      title: `Clone "${r.name}"`,
      description: "Enter the new role's code (lowercase, underscores). Permissions will be copied over.",
      label: "New role code",
      placeholder: "e.g. regional_inspector_2026",
      required: true, minLength: 3,
      confirmText: "Next",
    });
    if (!newCode) return;
    const newName = await askText({
      title: `Clone "${r.name}"`,
      description: "Display name for the new role.",
      label: "New role name",
      defaultValue: `${r.name} (copy)`,
      required: true, minLength: 2,
      confirmText: "Clone role",
    });
    if (!newName) return;
    start(async () => {
      try {
        await cloneRole({ sourceRoleId: r.id, newCode, newName });
        toast.success("Role cloned");
      } catch (e: any) {
        toast.error(e?.message ?? "Clone failed");
      }
    });
  }

  async function archive(r: Role) {
    const ok = await askConfirm({
      title: `Archive "${r.name}"?`,
      body: `Archived roles can't be assigned to new users. Existing assignments stay until removed by an admin. ${r.userCount} user${r.userCount === 1 ? " has" : "s have"} this role.`,
      destructive: true,
      confirmText: "Archive role",
    });
    if (!ok) return;
    start(async () => {
      try {
        await archiveRole(r.id);
        toast.success("Role archived");
      } catch (e: any) {
        toast.error(e?.message ?? "Archive failed");
      }
    });
  }

  async function unarchive(r: Role) {
    start(async () => {
      try {
        await unarchiveRole(r.id);
        toast.success("Role restored");
      } catch (e: any) {
        toast.error(e?.message ?? "Restore failed");
      }
    });
  }

  async function remove(r: Role) {
    if (r.userCount > 0) {
      toast.error(`Cannot delete — ${r.userCount} user${r.userCount === 1 ? "" : "s"} still have this role. Archive instead.`);
      return;
    }
    if (r.isBuiltIn) {
      toast.error("Built-in roles can't be deleted — archive them instead.");
      return;
    }
    const ok = await askConfirm({
      title: `Delete "${r.name}" permanently?`,
      body: "This is irreversible. Permission assignments are removed too.",
      destructive: true,
      confirmText: "Delete role",
    });
    if (!ok) return;
    start(async () => {
      try {
        await deleteRole(r.id);
        toast.success("Role deleted");
        if (activeId === r.id) setActiveId(roles.find((x) => x.id !== r.id)?.id);
      } catch (e: any) {
        toast.error(e?.message ?? "Delete failed");
      }
    });
  }

  return (
    <>
      {dialog}

      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm">
          <ShieldCheck className="h-4 w-4 text-brand-600" />
          <span className="text-slate-700 dark:text-slate-300">
            {permissions.length} permissions, {roles.filter((r) => !r.archivedAt).length} active roles
          </span>
        </div>
        <div className="flex items-center gap-2">
          {missingCatalogueCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              {missingCatalogueCount} catalogue {missingCatalogueCount === 1 ? "permission" : "permissions"} not yet in DB
            </span>
          )}
          <Button size="sm" variant="outline" onClick={syncCatalogue} disabled={pending}>
            <RefreshCw className="h-3.5 w-3.5" /> Sync from catalogue
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)} disabled={pending}>
            <Plus className="h-4 w-4" /> New role
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Left: role list */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Roles ({filteredRoles.length})</CardTitle>
            <CardDescription>Click a role to edit its permissions.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-3 space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search roles…"
                  className="pl-8 h-8 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Show archived
              </label>
            </div>

            <ul className="max-h-[640px] space-y-0.5 overflow-y-auto scrollbar-thin">
              {filteredRoles.map((r) => {
                const permCount = (rolePermissionMap[r.id] ?? []).length;
                const isActive = activeId === r.id;
                return (
                  <li key={r.id}>
                    <button
                      onClick={() => setActiveId(r.id)}
                      className={cn(
                        "group flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                        isActive
                          ? "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                          : "hover:bg-slate-100 dark:hover:bg-slate-800/60",
                        r.archivedAt && "opacity-60",
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-col items-start">
                        <span className="flex items-center gap-1.5 truncate">
                          {r.name}
                          {r.isBuiltIn && <span className="text-[9px] uppercase text-slate-400">built-in</span>}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">{r.code}</span>
                      </span>
                      <span className="flex items-center gap-1 text-[10px] text-slate-400">
                        {r.archivedAt ? (
                          <Badge tone="slate">archived</Badge>
                        ) : (
                          <>
                            <span>{permCount}p</span>
                            <span>·</span>
                            <span>{r.userCount}u</span>
                          </>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
              {filteredRoles.length === 0 && (
                <li className="rounded-md border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700">
                  No roles match.
                </li>
              )}
            </ul>
          </CardContent>
        </Card>

        {/* Right: editor */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2">
                {activeRole?.name ?? "—"}
                {activeRole?.isBuiltIn && <Badge tone="slate">built-in</Badge>}
                {activeRole?.archivedAt && <Badge tone="amber">archived</Badge>}
              </CardTitle>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono">{activeRole?.code}</span> · scope {activeRole?.scopeType} · {perms.size} permission{perms.size === 1 ? "" : "s"} selected · {activeRole?.userCount ?? 0} user{(activeRole?.userCount ?? 0) === 1 ? "" : "s"}
              </p>
              {activeRole?.description && (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{activeRole.description}</p>
              )}
            </div>
            {activeRole && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setEditTarget(activeRole)} disabled={pending}>
                  Edit
                </Button>
                <Button size="sm" variant="outline" onClick={() => clone(activeRole)} disabled={pending}>
                  <Copy className="h-3.5 w-3.5" /> Clone
                </Button>
                {activeRole.archivedAt ? (
                  <Button size="sm" variant="outline" onClick={() => unarchive(activeRole)} disabled={pending}>
                    <ArchiveRestore className="h-3.5 w-3.5" /> Restore
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => archive(activeRole)} disabled={pending}>
                    <Archive className="h-3.5 w-3.5" /> Archive
                  </Button>
                )}
                {!activeRole.isBuiltIn && (
                  <Button size="sm" variant="outline" onClick={() => remove(activeRole)} disabled={pending}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </Button>
                )}
              </div>
            )}
          </CardHeader>
          <CardContent className="max-h-[700px] space-y-4 overflow-y-auto scrollbar-thin">
            {!activeRole ? (
              <div className="rounded-md border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500 dark:border-slate-700">
                Pick a role from the list to edit its permissions.
              </div>
            ) : (
              <>
                <div>
                  <Label>Audit reason (required)</Label>
                  <Input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Add purpose-approval to Inspector for week-of audit"
                  />
                </div>
                <div className="flex justify-end">
                  <Button size="sm" onClick={savePermissions} disabled={pending || !reason.trim()}>
                    <Save className="h-3.5 w-3.5" /> {pending ? "Saving…" : "Save permissions"}
                  </Button>
                </div>

                {categories.map((cat) => {
                  const list = permsByCategory[cat];
                  if (!list || list.length === 0) return null;
                  const onCount = list.filter((p) => perms.has(p.id)).length;
                  return (
                    <div key={cat}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold">{cat}</h4>
                        <div className="flex items-center gap-2">
                          <Badge tone={onCount === list.length ? "green" : onCount === 0 ? "slate" : "brand"}>
                            {onCount} / {list.length}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => toggleCategory(cat)}
                            className="text-xs text-brand-600 hover:underline"
                          >
                            {onCount === list.length ? "Clear all" : "Select all"}
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1">
                        {list.map((p) => (
                          <label
                            key={p.id}
                            className="flex cursor-pointer items-start gap-3 rounded-md border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                          >
                            <input
                              type="checkbox"
                              checked={perms.has(p.id)}
                              onChange={() => togglePerm(p.id)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-500 focus:ring-brand-500"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-mono text-xs text-slate-700 dark:text-slate-300">{p.code}</div>
                              {p.description && (
                                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{p.description}</div>
                              )}
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {createOpen && (
        <CreateRoleDialog
          permissions={permissions}
          categories={categories}
          permsByCategory={permsByCategory}
          onClose={() => setCreateOpen(false)}
        />
      )}
      {editTarget && (
        <EditRoleDialog
          role={editTarget}
          onClose={() => setEditTarget(null)}
        />
      )}
    </>
  );
}

function CreateRoleDialog({
  permissions, categories, permsByCategory, onClose,
}: {
  permissions: Permission[];
  categories: readonly string[];
  permsByCategory: Record<string, Permission[]>;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState({
    code: "", name: "", scopeType: "entity" as any, description: "",
  });
  const [picked, setPicked] = React.useState<Set<string>>(new Set());

  function submit() {
    if (!/^[a-z][a-z0-9_]{2,40}$/.test(form.code.trim().toLowerCase())) {
      toast.error("Code must be lowercase letters/numbers/underscores, 3–40 chars, starting with a letter.");
      return;
    }
    if (form.name.trim().length < 2) { toast.error("Name is required."); return; }
    start(async () => {
      try {
        const codes = permissions.filter((p) => picked.has(p.id)).map((p) => p.code);
        await createRole({
          code: form.code,
          name: form.name,
          scopeType: form.scopeType,
          description: form.description.trim() || null,
          permissionCodes: codes,
        });
        toast.success("Role created");
        onClose();
      } catch (e: any) {
        const msg = e?.message ?? "Create failed";
        if (msg === "ROLE_CODE_TAKEN") toast.error("That code is already in use.");
        else if (msg === "INVALID_ROLE_CODE") toast.error("Invalid role code.");
        else toast.error(msg);
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="New role"
      description="Define a custom role and pick its initial permissions. You can change permissions any time later."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Creating…" : "Create role"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Code</Label>
            <Input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase() })}
              placeholder="e.g. regional_compliance_lead"
              className="font-mono"
            />
          </div>
          <div>
            <Label>Name</Label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Regional Compliance Lead"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Scope</Label>
            <Select value={form.scopeType} onChange={(e) => setForm({ ...form, scopeType: e.target.value as any })}>
              {SCOPE_TYPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </div>
          <div>
            <Label>Picked permissions</Label>
            <Input value={`${picked.size} of ${permissions.length}`} disabled />
          </div>
        </div>
        <div>
          <Label>Description (optional)</Label>
          <Textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What this role is for, who should hold it"
          />
        </div>

        <div>
          <Label>Initial permissions</Label>
          <div className="mt-1 max-h-72 space-y-3 overflow-y-auto rounded-md border border-slate-200 p-3 dark:border-slate-800">
            {categories.map((cat) => {
              const list = permsByCategory[cat];
              if (!list || list.length === 0) return null;
              return (
                <div key={cat}>
                  <div className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{cat}</div>
                  <div className="grid gap-1 sm:grid-cols-2">
                    {list.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={picked.has(p.id)}
                          onChange={() => {
                            setPicked((s) => {
                              const next = new Set(s);
                              if (next.has(p.id)) next.delete(p.id); else next.add(p.id);
                              return next;
                            });
                          }}
                          className="rounded border-slate-300"
                        />
                        <span className="font-mono">{p.code}</span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function EditRoleDialog({
  role, onClose,
}: { role: Role; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState({
    name: role.name,
    scopeType: role.scopeType as any,
    description: role.description ?? "",
  });

  function submit() {
    if (form.name.trim().length < 2) { toast.error("Name is required"); return; }
    start(async () => {
      try {
        await updateRoleMetadata({
          roleId: role.id,
          name: form.name,
          scopeType: form.scopeType,
          description: form.description.trim() || null,
        });
        toast.success("Role updated");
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
      title={`Edit "${role.name}"`}
      description="Code is immutable — clone the role if you need a different code."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <Label>Code (read-only)</Label>
          <Input value={role.code} disabled className="font-mono" />
        </div>
        <div>
          <Label>Name</Label>
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <Label>Scope</Label>
          <Select value={form.scopeType} onChange={(e) => setForm({ ...form, scopeType: e.target.value as any })}>
            {SCOPE_TYPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </div>
        <div>
          <Label>Description</Label>
          <Textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What this role is for"
          />
        </div>
      </div>
    </Dialog>
  );
}

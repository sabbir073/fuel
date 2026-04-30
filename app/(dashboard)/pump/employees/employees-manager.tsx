"use client";

import * as React from "react";
import { useTransition } from "react";
import { Plus, Trash2, UserPlus, Crown, Building2 } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, useDialogs } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/input";
import { inviteMyPumpEmployee, removeMyPumpEmployee } from "@/lib/db/mutations";
import { toast } from "sonner";

type AccessiblePump = {
  id: string; name: string; bpcCode: string;
  district: string; upazila: string;
  myRole: string;
};

type StaffRow = {
  userRoleId: string | null; // null for owners (they're not user_roles entries)
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  role: string;
  pumpId: string | null;
  pumpName: string | null;
  pumpBpc: string | null;
  grantedAt: Date | string | null;
  salesToday: number;
};

const ROLE_LABEL: Record<string, string> = {
  pump_owner: "Owner",
  pump_manager: "Manager",
  pump_cashier: "Cashier",
  pump_attendant: "Attendant",
};

const ROLE_TONE: Record<string, "amber" | "green" | "brand" | "slate"> = {
  pump_owner: "amber",
  pump_manager: "brand",
  pump_cashier: "green",
  pump_attendant: "slate",
};

const INVITE_ERROR_MESSAGES: Record<string, string> = {
  NAME_TOO_SHORT: "Name must be at least 2 characters.",
  PASSWORD_TOO_SHORT: "Password must be at least 6 characters.",
  EMAIL_OR_PHONE_REQUIRED: "Either email or phone is required.",
  EMAIL_TAKEN: "An account already exists with this email.",
  PHONE_TAKEN: "An account already exists with this phone number.",
  FORBIDDEN_NOT_PUMP_AUTHORITY: "You don't have authority over this pump.",
  ONLY_OWNER_CAN_INVITE_MANAGER: "Only the pump owner can invite a manager.",
};

export function EmployeesManager({
  accessiblePumps, ownedPumpIds, staff, canInviteManager,
}: {
  accessiblePumps: AccessiblePump[];
  ownedPumpIds: string[];
  staff: StaffRow[];
  canInviteManager: boolean;
}) {
  const [pending, start] = useTransition();
  const { askConfirm, dialog: confirmDialog } = useDialogs();
  const [addOpen, setAddOpen] = React.useState(false);

  // Group staff by pump for clearer display
  const grouped = React.useMemo(() => {
    const map = new Map<string, StaffRow[]>();
    for (const s of staff) {
      const key = s.pumpId ?? "_unknown";
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    // Order owners first, then managers, then cashiers, then attendants
    const order = ["pump_owner", "pump_manager", "pump_cashier", "pump_attendant"];
    for (const list of map.values()) {
      list.sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
    }
    return map;
  }, [staff]);

  async function remove(s: StaffRow) {
    if (!s.userRoleId) {
      toast.error("Pump owners can't be removed from here. Use the admin pump page to reassign ownership.");
      return;
    }
    const ok = await askConfirm({
      title: `Remove ${s.name ?? s.email ?? "this employee"}?`,
      body: `They lose the ${ROLE_LABEL[s.role] ?? s.role} role at ${s.pumpName ?? "this pump"}. Their account stays, just no access here.`,
      destructive: true,
      confirmText: "Remove",
    });
    if (!ok) return;
    start(async () => {
      try {
        await removeMyPumpEmployee(s.userRoleId!);
        toast.success("Employee removed");
      } catch (e: any) {
        const msg = e?.message ?? "Remove failed";
        toast.error(INVITE_ERROR_MESSAGES[msg] ?? msg);
      }
    });
  }

  return (
    <>
      {confirmDialog}

      <div className="space-y-4">
        {accessiblePumps.map((pump) => {
          const list = grouped.get(pump.id) ?? [];
          return (
            <div key={pump.id} className="rounded-md border border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800/60">
                <div className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <div>
                    <div className="font-semibold">{pump.name}</div>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono">{pump.bpcCode}</span> · {pump.district} · {pump.upazila} · I'm <Badge tone="slate" className="ml-1">{ROLE_LABEL[pump.myRole] ?? pump.myRole}</Badge>
                    </div>
                  </div>
                </div>
                <Badge tone="brand">{list.length} staff</Badge>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {list.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    No staff assigned to this pump yet.
                  </div>
                ) : (
                  list.map((s) => (
                    <div key={(s.userRoleId ?? s.userId) + s.role} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={s.name ?? s.email ?? "—"} />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{s.name ?? "—"}</span>
                            {s.role === "pump_owner" && <Crown className="h-3.5 w-3.5 text-amber-500" />}
                          </div>
                          <div className="text-xs text-slate-500">{s.phone ?? s.email ?? "—"}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={ROLE_TONE[s.role] ?? "slate"}>{ROLE_LABEL[s.role] ?? s.role}</Badge>
                        {s.role === "pump_attendant" && (
                          <Badge tone="slate">{s.salesToday} sale{s.salesToday === 1 ? "" : "s"} today</Badge>
                        )}
                        <Badge tone={s.status === "active" ? "green" : "slate"}>{s.status}</Badge>
                        {s.userRoleId && (
                          <Button size="sm" variant="outline" onClick={() => remove(s)} disabled={pending}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex justify-end">
        <Button onClick={() => setAddOpen(true)} disabled={pending}>
          <UserPlus className="h-4 w-4" /> Invite employee
        </Button>
      </div>

      {addOpen && (
        <InviteDialog
          accessiblePumps={accessiblePumps}
          ownedPumpIds={ownedPumpIds}
          canInviteManager={canInviteManager}
          onClose={() => setAddOpen(false)}
        />
      )}
    </>
  );
}

function InviteDialog({
  accessiblePumps, ownedPumpIds, canInviteManager, onClose,
}: {
  accessiblePumps: AccessiblePump[];
  ownedPumpIds: string[];
  canInviteManager: boolean;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState({
    pumpId: accessiblePumps[0]?.id ?? "",
    role: "pump_attendant" as "pump_manager" | "pump_cashier" | "pump_attendant",
    name: "",
    phone: "",
    email: "",
    password: "",
  });

  const isOwnedPump = ownedPumpIds.includes(form.pumpId);
  const availableRoles = (
    canInviteManager && isOwnedPump
      ? ["pump_manager", "pump_cashier", "pump_attendant"]
      : ["pump_cashier", "pump_attendant"]
  ) as Array<"pump_manager" | "pump_cashier" | "pump_attendant">;

  React.useEffect(() => {
    if (!availableRoles.includes(form.role)) {
      setForm((f) => ({ ...f, role: availableRoles[0] }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.pumpId]);

  function submit() {
    if (!form.pumpId) { toast.error("Pick a pump"); return; }
    if (form.name.trim().length < 2) { toast.error("Name is required"); return; }
    if (!form.phone && !form.email) { toast.error("Phone or email is required"); return; }
    if (form.password.length < 6) { toast.error("Password must be at least 6 characters"); return; }

    start(async () => {
      try {
        await inviteMyPumpEmployee({
          pumpId: form.pumpId,
          role: form.role,
          name: form.name.trim(),
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
          password: form.password,
        });
        toast.success(`${ROLE_LABEL[form.role]} invited — they can sign in with their phone/email.`);
        onClose();
      } catch (e: any) {
        const msg = e?.message ?? "Invite failed";
        toast.error(INVITE_ERROR_MESSAGES[msg] ?? msg);
      }
    });
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Invite a pump employee"
      description="Create the account and assign their role. They can sign in immediately with the password you set — share it with them securely."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button onClick={submit} disabled={pending}>{pending ? "Inviting…" : "Create employee"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <Label>Pump</Label>
            <Select value={form.pumpId} onChange={(e) => setForm({ ...form, pumpId: e.target.value })}>
              {accessiblePumps.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.bpcCode})</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Role</Label>
            <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as any })}>
              {availableRoles.map((r) => (
                <option key={r} value={r}>{ROLE_LABEL[r]}</option>
              ))}
            </Select>
            {!isOwnedPump && (
              <div className="mt-1 text-xs text-slate-500">
                You're a manager here, not the owner — only the owner can invite another manager.
              </div>
            )}
          </div>
        </div>

        <div>
          <Label>Full name</Label>
          <Input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Md. Karim Uddin"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <Label>Phone</Label>
            <Input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="01XXXXXXXXX"
            />
          </div>
          <div>
            <Label>Email (optional)</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="employee@example.com"
            />
          </div>
        </div>

        <div>
          <Label>Initial password</Label>
          <Input
            type="text"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="At least 6 characters"
          />
          <div className="mt-1 text-xs text-slate-500">
            Share this with the employee — they can change it from their account page after signing in.
          </div>
        </div>
      </div>
    </Dialog>
  );
}

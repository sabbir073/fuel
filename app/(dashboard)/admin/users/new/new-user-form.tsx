"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScopePicker, type Scope } from "@/components/admin/scope-picker";
import { createUser } from "@/lib/db/mutations";
import { toast } from "sonner";

type RoleOpt = { id: string; code: string; name: string; scopeType: string };
type EntityOpt = { id: string; label: string };

export function NewUserForm({
  roles, pumps, depots,
}: { roles: RoleOpt[]; pumps: EntityOpt[]; depots: EntityOpt[] }) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [roleCode, setRoleCode] = React.useState("");
  const [scope, setScope] = React.useState<Scope>({});

  const selectedRole = roles.find((r) => r.code === roleCode);
  const scopeType = selectedRole?.scopeType ?? "national";

  // Reset scope when role changes
  React.useEffect(() => { setScope({}); }, [roleCode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const out = await createUser({
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        password,
        initialRoleCode: roleCode || undefined,
        initialScope: roleCode ? scope : undefined,
      });
      toast.success("User created");
      router.push(`/admin/users/${out.id}`);
    } catch (err: any) {
      toast.error(err?.message ?? "Failed to create user");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-3">
      <Card className="md:col-span-2">
        <CardHeader><CardTitle>Identity</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Full name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Md. Karim Uddin" required minLength={2} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>Email (optional if phone is set)</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="officer@nsfs.demo" />
            </div>
            <div>
              <Label>Phone (optional if email is set)</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+8801XXXXXXXXX" />
            </div>
          </div>
          <div>
            <Label>Initial password</Label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
            <div className="mt-1 text-xs text-slate-500">User can change after first sign-in. Minimum 6 characters.</div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Initial role (optional)</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Role</Label>
            <Select value={roleCode} onChange={(e) => setRoleCode(e.target.value)}>
              <option value="">— None (assign later) —</option>
              {roles.map((r) => (
                <option key={r.id} value={r.code}>{r.name}</option>
              ))}
            </Select>
            {selectedRole && (
              <div className="mt-1 text-xs text-slate-500">
                Scope: <span className="font-medium">{selectedRole.scopeType}</span>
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
        </CardContent>
      </Card>

      <div className="md:col-span-3 flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => router.push("/admin/users")} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create user"}
        </Button>
      </div>
    </form>
  );
}

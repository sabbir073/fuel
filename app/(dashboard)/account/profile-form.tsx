"use client";

import * as React from "react";
import { useTransition } from "react";
import { Save, RotateCcw } from "lucide-react";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { updateMyProfile } from "@/lib/db/mutations";
import { toast } from "sonner";

type Initial = { name: string; email: string; phone: string };

const ERROR_MESSAGES: Record<string, string> = {
  NAME_TOO_SHORT: "Name must be at least 2 characters.",
  EMAIL_TAKEN: "That email is already in use by another account.",
  PHONE_TAKEN: "That phone number is already in use by another account.",
  EMAIL_OR_PHONE_REQUIRED: "Either email or phone must remain set so you can sign in.",
};

export function ProfileForm({ initial }: { initial: Initial }) {
  const [pending, start] = useTransition();
  const [form, setForm] = React.useState(initial);

  const dirty =
    form.name !== initial.name ||
    form.email !== initial.email ||
    form.phone !== initial.phone;

  function reset() { setForm(initial); }

  function save() {
    start(async () => {
      try {
        await updateMyProfile({
          name: form.name,
          email: form.email,
          phone: form.phone,
        });
        toast.success("Profile updated");
      } catch (e: any) {
        const msg = e?.message ?? "Update failed";
        toast.error(ERROR_MESSAGES[msg] ?? msg);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <Label>Full name</Label>
        <Input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Md. Karim Uddin"
        />
      </div>
      <div>
        <Label>Email</Label>
        <Input
          type="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="you@nsfs.demo"
        />
      </div>
      <div>
        <Label>Phone</Label>
        <Input
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="+8801XXXXXXXXX"
        />
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/60">
        <Button variant="outline" onClick={reset} disabled={!dirty || pending}>
          <RotateCcw className="h-4 w-4" /> Reset
        </Button>
        <Button onClick={save} disabled={!dirty || pending}>
          <Save className="h-4 w-4" /> {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </div>
  );
}

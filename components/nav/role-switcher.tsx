"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Repeat, ChevronRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ROLE_LABEL, ROLE_TIER } from "@/lib/auth/rbac";
import { TIER_LABEL } from "./role-nav";
import type { RoleCode, DashboardTier } from "@/lib/types";
import { useLanguage } from "@/lib/i18n";
import { toast } from "sonner";

const TIER_ORDER: DashboardTier[] = ["admin", "gov", "depot", "pump", "customer"];

const ALL_ROLES_BY_TIER: Record<DashboardTier, RoleCode[]> = {
  admin: [],
  gov: [],
  depot: [],
  pump: [],
  customer: [],
};
for (const code of Object.keys(ROLE_LABEL) as RoleCode[]) {
  ALL_ROLES_BY_TIER[ROLE_TIER[code]].push(code);
}

export function RoleSwitcher() {
  const { data: session, update } = useSession();
  const { t } = useLanguage();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const userRoles = (session?.user?.roles ?? []) as RoleCode[];
  const activeRole = session?.user?.activeRole as RoleCode | undefined;
  const isSuperAdmin = userRoles.includes("super_admin");

  // Only super_admin can switch (and they can switch to ANY role for testing).
  if (!isSuperAdmin) return null;

  async function pickRole(role: RoleCode) {
    if (role === activeRole) {
      setOpen(false);
      return;
    }
    setPending(true);
    try {
      await update({ activeRole: role });
      const tier = ROLE_TIER[role];
      router.push(`/${tier}`);
      router.refresh();
      toast.success(`${t({ en: "Now acting as", bn: "এখন ভূমিকা" })}: ${ROLE_LABEL[role]}`);
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Switch failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="border-t border-slate-200 p-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={pending}
          className="flex w-full items-center justify-between rounded-md bg-brand-50 px-3 py-2 text-xs text-brand-700 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/50 disabled:opacity-50"
        >
          <span className="flex items-center gap-2">
            <Repeat className="h-3.5 w-3.5" />
            <span className="font-medium">{t({ en: "Switch role", bn: "ভূমিকা পরিবর্তন" })}</span>
          </span>
          <ChevronRight className="h-3 w-3" />
        </button>
        {activeRole && (
          <div className="mt-2 px-3 text-[10px] uppercase tracking-wider text-slate-400">
            {t({ en: "Acting as", bn: "ভূমিকা" })}:{" "}
            <span className="text-slate-600 dark:text-slate-300">{ROLE_LABEL[activeRole]}</span>
          </div>
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t({ en: "Switch role", bn: "ভূমিকা পরিবর্তন" })}
        description={t({
          en: "Super Admin can act as any role across the system. Pick a role to inherit that role's dashboard tier and view.",
          bn: "সুপার অ্যাডমিন যে কোনো ভূমিকায় কাজ করতে পারেন। একটি ভূমিকা বেছে নিন।",
        })}
        size="lg"
        footer={
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            {t({ en: "Cancel", bn: "বাতিল" })}
          </Button>
        }
      >
        <div className="space-y-4">
          {TIER_ORDER.map((tier) => {
            const roles = ALL_ROLES_BY_TIER[tier];
            if (roles.length === 0) return null;
            return (
              <div key={tier}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    /{tier}
                  </span>
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t(TIER_LABEL[tier])}
                  </span>
                  <span className="text-xs text-slate-400">{roles.length} role{roles.length === 1 ? "" : "s"}</span>
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {roles.map((role) => {
                    const isActive = role === activeRole;
                    const isAssigned = userRoles.includes(role);
                    return (
                      <button
                        key={role}
                        onClick={() => pickRole(role)}
                        disabled={pending}
                        className={cn(
                          "flex items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors disabled:opacity-50",
                          isActive
                            ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200"
                            : "border-slate-200 hover:border-brand-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/60",
                        )}
                      >
                        <span>
                          <span className="font-medium">{ROLE_LABEL[role]}</span>
                          {isAssigned && (
                            <span className="ml-2 inline-block rounded-full bg-emerald-100 px-1.5 py-0 text-[9px] uppercase text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                              assigned
                            </span>
                          )}
                        </span>
                        {isActive && <Check className="h-4 w-4 text-brand-600 dark:text-brand-300" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Dialog>
    </>
  );
}

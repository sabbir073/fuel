"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { Sidebar } from "@/components/nav/sidebar";
import { Topbar } from "@/components/nav/topbar";
import { TIER_LABEL } from "@/components/nav/role-nav";
import { ROLE_LABEL, ROLE_TIER } from "@/lib/auth/rbac";
import type { DashboardTier, RoleCode } from "@/lib/types";
import { useLanguage } from "@/lib/i18n";

const KNOWN_TIERS: DashboardTier[] = ["admin", "gov", "depot", "pump", "customer"];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const { t } = useLanguage();
  const [drawerOpen, setDrawerOpen] = React.useState(false);

  const activeRole: RoleCode = (session?.user?.activeRole ?? session?.user?.roles?.[0] ?? "vehicle_owner") as RoleCode;
  // Tier comes from the URL when on a tier-specific page, otherwise (e.g. /account)
  // we fall back to the active role's tier so the sidebar still makes sense.
  const urlSegment = pathname.split("/")[1] as DashboardTier;
  const tier: DashboardTier = KNOWN_TIERS.includes(urlSegment) ? urlSegment : ROLE_TIER[activeRole] ?? "customer";

  const user = {
    name: session?.user?.name ?? "Demo User",
    email: session?.user?.email ?? "demo@nsfs.local",
    role: ROLE_LABEL[activeRole],
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Desktop sidebar */}
      <div className="hidden md:flex">
        <Sidebar tier={tier} />
      </div>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <div className="relative h-full">
            <Sidebar tier={tier} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar user={user} tierLabel={t(TIER_LABEL[tier])} onMenuClick={() => setDrawerOpen(true)} />
        <main className="flex-1 p-4 md:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

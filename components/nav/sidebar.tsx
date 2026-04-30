"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fuel } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV, TIER_LABEL, type NavItem } from "./role-nav";
import type { DashboardTier } from "@/lib/types";
import { useLanguage } from "@/lib/i18n";
import { RoleSwitcher } from "./role-switcher";

export function Sidebar({ tier, onNavigate }: { tier: DashboardTier; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const groups = NAV[tier];

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-5 dark:border-slate-800">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-500 text-white">
          <Fuel className="h-4 w-4" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold">NSFS</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{t(TIER_LABEL[tier])}</span>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4">
        {groups.map((group, gi) => (
          <div key={gi} className={cn("mb-4", gi === 0 && "mt-0")}>
            {group.label && (
              <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t(group.label)}
              </div>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <SidebarItem key={item.href} item={item} active={isActive(pathname, item.href)} onNavigate={onNavigate} />
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Role switcher (only renders for super_admin) */}
      <RoleSwitcher />
    </aside>
  );
}

function isActive(pathname: string, href: string) {
  if (href === pathname) return true;
  return pathname.startsWith(href + "/");
}

function SidebarItem({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const { t } = useLanguage();
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={item.href}
        onClick={onNavigate}
        className={cn(
          "group flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm transition-colors",
          active
            ? "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200"
            : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/60",
        )}
      >
        <span className="flex items-center gap-3">
          <Icon className={cn("h-4 w-4", active ? "text-brand-600 dark:text-brand-300" : "text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200")} />
          <span>{t(item.label)}</span>
        </span>
        {item.badge && (
          <span className="rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            {item.badge}
          </span>
        )}
      </Link>
    </li>
  );
}

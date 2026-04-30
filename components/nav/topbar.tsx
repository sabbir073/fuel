"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, Menu, Moon, Search, Sun, LogOut, User as UserIcon, Globe2 } from "lucide-react";
import { useTheme } from "next-themes";
import { signOut } from "next-auth/react";
import { Avatar } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";

export function Topbar({
  user,
  tierLabel,
  onMenuClick,
}: {
  user: { name: string; email?: string; role?: string };
  tierLabel: string;
  onMenuClick?: () => void;
}) {
  const { theme, setTheme } = useTheme();
  const { lang, toggle: toggleLang } = useLanguage();
  const [menuOpen, setMenuOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 md:px-6 dark:border-slate-800 dark:bg-slate-950">
      <button
        onClick={onMenuClick}
        className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="hidden md:block text-sm text-slate-500 dark:text-slate-400">
        {tierLabel}
      </div>

      <div className="ml-auto flex flex-1 max-w-md items-center">
        <label className="relative w-full">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            placeholder="Search cards, users, pumps…"
            className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-800 dark:bg-slate-900"
          />
        </label>
      </div>

      <button
        onClick={toggleLang}
        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label="Toggle language"
      >
        <Globe2 className="h-3.5 w-3.5" />
        {lang === "en" ? "বাংলা" : "English"}
      </button>

      <button
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label="Toggle theme"
      >
        <Sun className="h-4 w-4 dark:hidden" />
        <Moon className="hidden h-4 w-4 dark:block" />
      </button>

      <button
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-brand-500" />
      </button>

      <div className="relative">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Avatar name={user.name} size={32} />
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 z-40 mt-2 w-56 rounded-md border border-slate-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{user.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{user.email}</div>
                {user.role && (
                  <div className="mt-1.5 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-[10px] text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                    {user.role}
                  </div>
                )}
              </div>
              <div className="py-1 text-sm">
                <Link href="/account" className={menuItemClass()}>
                  <UserIcon className="h-4 w-4" /> My Account
                </Link>
                <button onClick={() => signOut({ callbackUrl: "/login" })} className={menuItemClass()}>
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </header>
  );
}

function menuItemClass() {
  return cn(
    "flex w-full items-center gap-2 px-4 py-2 text-left text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800",
  );
}

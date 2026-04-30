"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Search, Globe2, Phone, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GovEmblem } from "./emblem";
import { useLanguage, type Bilingual } from "@/lib/i18n";

type NavItem = {
  label: Bilingual;
  href?: string;
  children?: { label: Bilingual; href: string }[];
};

const NAV: NavItem[] = [
  { label: { en: "Home", bn: "হোম" }, href: "/" },
  {
    label: { en: "Services", bn: "সেবাসমূহ" },
    children: [
      { label: { en: "Get a Fuel Pass", bn: "ফুয়েল পাস নিন" }, href: "/register" },
      { label: { en: "Top up wallet", bn: "ওয়ালেট রিচার্জ" }, href: "/customer/wallet" },
      { label: { en: "My fuel quota", bn: "আমার কোটা" }, href: "/customer" },
      { label: { en: "Apply for farming fuel", bn: "কৃষি কোটার আবেদন" }, href: "/customer/purposes" },
      { label: { en: "File a complaint", bn: "অভিযোগ দাখিল" }, href: "/customer/complaints" },
    ],
  },
  { label: { en: "Notices", bn: "বিজ্ঞপ্তি" }, href: "/#notices" },
  { label: { en: "Citizen Charter", bn: "নাগরিক সনদ" }, href: "/#charter" },
  { label: { en: "Help & FAQ", bn: "সাহায্য" }, href: "/#help" },
  { label: { en: "Contact", bn: "যোগাযোগ" }, href: "/#contact" },
];

export function GovHeader() {
  const { lang, toggle, t } = useLanguage();
  const [openMenu, setOpenMenu] = React.useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <header>
      {/* Top utility strip */}
      <div className="bg-[#006A4E] text-[11px] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 md:px-6">
          <div className="flex items-center gap-3">
            <Link href="https://bangladesh.gov.bd" target="_blank" rel="noopener" className="hover:underline">
              {t({ en: "National Portal", bn: "জাতীয় তথ্য বাতায়ন" })}
            </Link>
            <span className="hidden opacity-50 md:inline">|</span>
            <Link href="/#ministries" className="hidden hover:underline md:inline">
              {t({ en: "All Ministries", bn: "সকল মন্ত্রণালয়" })}
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggle}
              className="inline-flex items-center gap-1 hover:underline"
              aria-label="Toggle language"
            >
              <Globe2 className="h-3 w-3" />
              {lang === "en" ? "বাংলা" : "English"}
            </button>
            <span className="opacity-50">|</span>
            <Link href="tel:16xxx" className="inline-flex items-center gap-1 hover:underline">
              <Phone className="h-3 w-3" /> {t({ en: "Helpline 16xxx", bn: "হেল্পলাইন ১৬xxx" })}
            </Link>
          </div>
        </div>
      </div>

      {/* Ministry banner */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-4 md:px-6">
          <Link href="/" className="flex items-center gap-3">
            <GovEmblem size={64} />
            <div className="flex-1 leading-tight">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 md:text-[11px]">
                {t({
                  en: "Government of the People's Republic of Bangladesh",
                  bn: "গণপ্রজাতন্ত্রী বাংলাদেশ সরকার",
                })}
              </div>
              <div className="text-[13px] font-semibold text-[#006A4E] md:text-[15px]">
                {t({
                  en: "Energy & Mineral Resources Division · Bangladesh Petroleum Corporation",
                  bn: "জ্বালানি ও খনিজ সম্পদ বিভাগ · বাংলাদেশ পেট্রোলিয়াম কর্পোরেশন",
                })}
              </div>
              <div className="mt-0.5 text-base font-bold text-slate-900 md:text-lg">
                {t({ en: "National Smart Fuel System", bn: "জাতীয় স্মার্ট জ্বালানি ব্যবস্থা" })}
                <span className="ml-2 text-xs font-normal text-slate-500">(NSFS)</span>
              </div>
            </div>
          </Link>
          <div className="hidden lg:block">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                placeholder={t({ en: "Search this site…", bn: "অনুসন্ধান…" })}
                className="h-9 w-72 rounded-md border border-slate-300 pl-9 pr-3 text-sm focus:border-[#006A4E] focus:outline-none focus:ring-2 focus:ring-[#006A4E]/30"
              />
            </label>
          </div>
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 lg:hidden"
            aria-label="Open menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Primary nav (desktop) */}
      <nav className="hidden border-b-4 border-[#F42A41] bg-[#006A4E] text-white lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 md:px-6">
          <ul className="flex flex-wrap items-center">
            {NAV.map((item) => (
              <li key={item.label.en} className="relative">
                {item.children ? (
                  <>
                    <button
                      onMouseEnter={() => setOpenMenu(item.label.en)}
                      onClick={() => setOpenMenu(openMenu === item.label.en ? null : item.label.en)}
                      className={cn(
                        "inline-flex items-center gap-1 px-4 py-3 text-sm font-medium hover:bg-[#005A40]",
                        openMenu === item.label.en && "bg-[#005A40]",
                      )}
                    >
                      {t(item.label)}
                      <ChevronDown className="h-3 w-3" />
                    </button>
                    {openMenu === item.label.en && (
                      <div
                        onMouseLeave={() => setOpenMenu(null)}
                        className="absolute left-0 top-full z-30 min-w-[280px] rounded-b-md border border-slate-200 bg-white text-slate-800 shadow-lg"
                      >
                        <ul className="py-2">
                          {item.children.map((c) => (
                            <li key={c.href}>
                              <Link
                                href={c.href}
                                onClick={() => setOpenMenu(null)}
                                className="block px-4 py-2 text-sm hover:bg-slate-50 hover:text-[#006A4E]"
                              >
                                <div>{t(c.label)}</div>
                                <div className="text-[11px] text-slate-400">
                                  {lang === "bn" ? c.label.en : c.label.bn}
                                </div>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <Link href={item.href!} className="block px-4 py-3 text-sm font-medium hover:bg-[#005A40]">
                    {t(item.label)}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2 py-2">
            <Link href="/login" className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium hover:bg-white/20">
              {t({ en: "Sign in", bn: "লগইন" })}
            </Link>
            <Link
              href="/register"
              className="rounded-md bg-[#F42A41] px-3 py-1.5 text-xs font-medium hover:bg-[#D81B30]"
            >
              {t({ en: "Register", bn: "নিবন্ধন" })}
            </Link>
          </div>
        </div>
      </nav>

      {/* Primary nav (mobile drawer) */}
      {mobileOpen && (
        <nav className="border-b-4 border-[#F42A41] bg-[#006A4E] text-white lg:hidden">
          <ul className="divide-y divide-white/10">
            {NAV.flatMap((item) =>
              item.children
                ? item.children.map((c) => (
                    <li key={c.href}>
                      <Link
                        href={c.href}
                        onClick={() => setMobileOpen(false)}
                        className="block px-5 py-3 text-sm font-medium hover:bg-[#005A40]"
                      >
                        {t(c.label)}
                      </Link>
                    </li>
                  ))
                : [
                    <li key={item.href}>
                      <Link
                        href={item.href!}
                        onClick={() => setMobileOpen(false)}
                        className="block px-5 py-3 text-sm font-medium hover:bg-[#005A40]"
                      >
                        {t(item.label)}
                      </Link>
                    </li>,
                  ],
            )}
            <li className="flex gap-2 px-5 py-3">
              <Link href="/login" className="flex-1 rounded-md bg-white/10 px-3 py-2 text-center text-xs font-medium">
                {t({ en: "Sign in", bn: "লগইন" })}
              </Link>
              <Link href="/register" className="flex-1 rounded-md bg-[#F42A41] px-3 py-2 text-center text-xs font-medium">
                {t({ en: "Register", bn: "নিবন্ধন" })}
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

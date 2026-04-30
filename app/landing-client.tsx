"use client";

import Link from "next/link";
import {
  CreditCard, Wallet, Sprout, MapPin, MessageSquareWarning, ShieldCheck,
  FileText, Phone, ChevronRight, ArrowRight, Megaphone, Newspaper, Calendar,
  ScrollText, Fuel, Users, Globe2,
} from "lucide-react";
import { GovHeader } from "@/components/gov/header";
import { GovFooter } from "@/components/gov/footer";
import { GovEmblem } from "@/components/gov/emblem";
import { useLanguage, type Bilingual } from "@/lib/i18n";

export type NoticeItem = {
  day: string;
  month: string;
  title: { en: string; bn: string };
  tag?: { en: string; bn: string };
  tagTone?: string;
};

export default function LandingClient({ notices }: { notices: NoticeItem[] }) {
  const { t } = useLanguage();
  const NOTICES_LIST = notices.length > 0 ? notices : FALLBACK_NOTICES;

  return (
    <div className="bg-white text-slate-900">
      <GovHeader />

      {/* ── Hero ──────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-[#006A4E]">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "22px 22px",
          }}
        />
        <div
          aria-hidden
          className="absolute right-[-10%] top-1/2 h-[480px] w-[480px] -translate-y-1/2 rounded-full bg-[#F42A41] opacity-[0.18] blur-3xl"
        />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-5 md:gap-8 md:px-6 md:py-20">
          <div className="md:col-span-3 text-white">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">
              <ShieldCheck className="h-3 w-3" />
              {t({
                en: "An initiative of the Energy & Mineral Resources Division",
                bn: "জ্বালানি ও খনিজ সম্পদ বিভাগের উদ্যোগ",
              })}
            </div>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
              {t({ en: "One Card.", bn: "এক কার্ডে।" })}
              <br />
              <span className="text-[#FFE2B7]">
                {t({ en: "Every Vehicle.", bn: "প্রতিটি যানবাহনে।" })}
              </span>
            </h1>
            <p className="mt-3 text-lg font-medium md:text-xl">
              {t({
                en: "Fair quota. Hassle-free refuel. One unified citizen account.",
                bn: "ন্যায্য কোটা · ঝামেলাহীন জ্বালানি গ্রহণ · এক নাগরিক অ্যাকাউন্ট",
              })}
            </p>
            <p className="mt-4 max-w-xl text-sm text-emerald-50/90 md:text-base">
              {t({
                en: "Apply online for your free digital Fuel Pass with a unique 8-digit Card ID. Top up the wallet via bKash, Nagad or Rocket. Use it at any NSFS-enabled fuel pump nationwide.",
                bn: "অনলাইনে আবেদন করুন এবং ৮-অঙ্কের কার্ড আইডিসহ বিনামূল্যে ডিজিটাল ফুয়েল পাস পান। বিকাশ, নগদ বা রকেটে ওয়ালেট রিচার্জ করুন। দেশের যে কোনো NSFS পাম্পে ব্যবহার করুন।",
              })}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-md bg-[#F42A41] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-red-900/30 hover:bg-[#D81B30]"
              >
                {t({ en: "Get my Fuel Pass", bn: "ফুয়েল পাস নিন" })} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-md border border-white/40 px-5 py-3 text-sm font-medium hover:bg-white/10"
              >
                {t({ en: "Sign in", bn: "লগইন" })}
              </Link>
              <Link
                href="/find-pump"
                className="inline-flex items-center gap-2 rounded-md px-2 py-3 text-sm font-medium text-emerald-50 hover:underline"
              >
                <MapPin className="h-4 w-4" /> {t({ en: "Find a pump near me", bn: "নিকটস্থ পাম্প খুঁজুন" })}
              </Link>
            </div>
          </div>

          {/* Card visual */}
          <div className="relative flex items-center justify-center md:col-span-2">
            <div className="relative aspect-[1.586/1] w-full max-w-md rotate-[-3deg] overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-700 via-[#006A4E] to-emerald-500 p-6 text-white shadow-2xl ring-1 ring-white/20">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.2em] opacity-80">NSFS · বাংলাদেশ</div>
                  <div className="mt-1 text-sm opacity-90">
                    {t({ en: "National Fuel Card", bn: "জাতীয় ফুয়েল কার্ড" })}
                  </div>
                </div>
                <GovEmblem size={36} />
              </div>
              <div className="mt-10 font-mono text-3xl tracking-[0.2em]">1234-5678</div>
              <div className="mt-2 text-xs opacity-80">
                {t({ en: "8-digit Card ID · valid 5 years", bn: "৮-অঙ্কের কার্ড · ৫ বছর মেয়াদ" })}
              </div>
              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="text-[10px] uppercase opacity-70">
                    {t({ en: "Holder", bn: "কার্ডধারী" })}
                  </div>
                  <div className="text-sm font-medium">Karim Hasan</div>
                </div>
                <div className="absolute bottom-4 right-4 inline-flex h-7 w-9 items-center justify-center rounded bg-white/15 text-[10px] backdrop-blur">
                  NFC
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats band (full-width, right under hero) ─────────── */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 divide-x divide-slate-200 px-4 py-6 md:grid-cols-4 md:px-6">
          <Stat icon={Users} figure={t({ en: "48.2 M", bn: "৪.৮ কোটি" })} caption={t({ en: "Citizens with active Fuel Pass", bn: "সক্রিয় ফুয়েল পাস" })} />
          <Stat icon={Phone} figure="24×7" caption={t({ en: "Helpline support", bn: "হেল্পলাইন সহায়তা" })} />
          <Stat icon={MapPin} figure={t({ en: "64", bn: "৬৪" })} caption={t({ en: "Districts covered", bn: "জেলায় বিস্তৃত" })} />
          <Stat icon={ScrollText} figure={t({ en: "≤ 1 min", bn: "≤ ১ মিনিট" })} caption={t({ en: "To get your digital pass", bn: "ডিজিটাল পাস প্রাপ্তি" })} />
        </div>
      </section>

      {/* ── Hotline strip (horizontal full-width) ─────────────── */}
      <section className="bg-gradient-to-r from-[#F42A41] via-[#D81B30] to-[#A00B23] py-5 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start gap-4 px-4 md:flex-row md:items-center md:justify-between md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium uppercase tracking-wider opacity-90">
                {t({ en: "Emergency Hotline", bn: "জরুরি হটলাইন" })}
              </div>
              <div className="text-lg font-semibold md:text-xl">
                {t({
                  en: "Call any time — free of charge from any operator",
                  bn: "যে কোনো অপারেটর থেকে বিনামূল্যে — যে কোনো সময়",
                })}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:gap-5">
            <Hotline name={t({ en: "NSFS", bn: "এনএসএফএস" })} num="16xxx" bn="১৬xxx" />
            <Hotline name={t({ en: "Gov info", bn: "সরকারি তথ্য" })} num="333" bn="৩৩৩" />
            <Hotline name={t({ en: "Emergency", bn: "জরুরি সেবা" })} num="999" bn="৯৯৯" />
            <Hotline name={t({ en: "Fire", bn: "ফায়ার" })} num="102" bn="১০২" />
          </div>
        </div>
      </section>

      {/* ── Citizen services (full-width grid) ────────────────── */}
      <section className="bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <SectionHeader
            kicker={{ en: "e-Services", bn: "ই-সেবা" }}
            title={{ en: "Citizen Services", bn: "নাগরিক সেবা" }}
            subtitle={{
              en: "Everything you need from NSFS as a citizen — apply, top up, track, and get help, online.",
              bn: "এনএসএফএস থেকে আপনার প্রয়োজনীয় সকল সেবা — আবেদন, ওয়ালেট রিচার্জ, ট্র্যাকিং ও সহায়তা।",
            }}
          />
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4">
            <ServiceTile icon={CreditCard}             title={{ en: "Get a Fuel Pass",  bn: "ফুয়েল পাস নিন" }}        href="/register" />
            <ServiceTile icon={Wallet}                 title={{ en: "Top up Wallet",    bn: "ওয়ালেট রিচার্জ" }}      href="/customer/wallet" />
            <ServiceTile icon={ScrollText}             title={{ en: "My Fuel Quota",    bn: "আমার কোটা" }}            href="/customer" />
            <ServiceTile icon={Sprout}                 title={{ en: "Farming Quota",    bn: "কৃষি কোটা" }}            href="/customer/purposes" />
            <ServiceTile icon={MapPin}                 title={{ en: "Find a Pump",      bn: "নিকটস্থ পাম্প" }}        href="/find-pump" />
            <ServiceTile icon={ShieldCheck}            title={{ en: "Verify a Card",    bn: "কার্ড যাচাই" }}          href="/verify-card" />
            <ServiceTile icon={MessageSquareWarning}   title={{ en: "File a Complaint", bn: "অভিযোগ" }}                href="/customer/complaints" />
            <ServiceTile icon={FileText}               title={{ en: "Sale Statement",   bn: "বিবরণী" }}                href="/customer/sales" />
          </div>
        </div>
      </section>

      {/* ── Notices (full-width 2-column table layout) ────────── */}
      <section id="notices" className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionHeader
              kicker={{ en: "Notice Board", bn: "বিজ্ঞপ্তি বোর্ড" }}
              title={{ en: "Notices & Circulars", bn: "বিজ্ঞপ্তি ও পরিপত্র" }}
            />
            <Link href="#" className="inline-flex items-center gap-1 text-sm font-medium text-[#006A4E] hover:underline">
              {t({ en: "View all notices", bn: "সকল বিজ্ঞপ্তি দেখুন" })} <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-6 overflow-hidden rounded-lg border border-slate-200">
            <ul className="divide-y divide-slate-200">
              {NOTICES_LIST.map((n, i) => (
                <li key={i} className="flex items-start gap-4 px-5 py-4 hover:bg-slate-50">
                  <div className="flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-md bg-[#006A4E] text-white">
                    <div className="text-base font-bold leading-none">{n.day}</div>
                    <div className="text-[10px] uppercase tracking-wider opacity-90">{n.month}</div>
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href="#" className="text-sm font-medium text-slate-900 hover:text-[#006A4E]">
                        {t(n.title)}
                      </Link>
                      {n.tag && (
                        <span className={`rounded px-2 py-0.5 text-[10px] font-medium uppercase ${n.tagTone}`}>
                          {t(n.tag)}
                        </span>
                      )}
                    </div>
                  </div>
                  <Link href="#" className="hidden text-xs font-medium text-[#006A4E] hover:underline md:inline">
                    PDF ↓
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── How to use (3 steps) ──────────────────────────────── */}
      <section className="border-y border-slate-200 bg-gradient-to-br from-emerald-50/60 via-white to-slate-50/60 py-14">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <SectionHeader
            kicker={{ en: "How to use", bn: "কীভাবে ব্যবহার করবেন" }}
            title={{ en: "Three steps. Then refuel anywhere.", bn: "তিনটি ধাপ। তারপর যে কোনো পাম্পে।" }}
          />
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
            <Step
              n={1}
              title={{ en: "Sign up with NID", bn: "এনআইডি দিয়ে নিবন্ধন" }}
              desc={{
                en: "Verify your NID (or birth certificate for under-18), declare a vehicle (or apply for a non-vehicle purpose), and your digital Fuel Pass with a unique 8-digit Card ID is generated instantly.",
                bn: "আপনার এনআইডি (বা ১৮ বছরের নিচে হলে জন্মনিবন্ধন) যাচাই করুন, যানবাহন বা অ-যানবাহন উদ্দেশ্য ঘোষণা করুন এবং তাৎক্ষণিকভাবে ৮-অঙ্কের কার্ড আইডিসহ ডিজিটাল ফুয়েল পাস পান।",
              }}
            />
            <Step
              n={2}
              title={{ en: "Top up your wallet", bn: "ওয়ালেট রিচার্জ" }}
              desc={{
                en: "Add taka via bKash, Nagad, or Rocket — or over the counter at any NSFS pump cashier. A small per-refuel administrative fee is deducted at every sale.",
                bn: "বিকাশ, নগদ বা রকেট থেকে — কিংবা যে কোনো NSFS পাম্পের ক্যাশিয়ারের কাছে নগদ অর্থে রিচার্জ করুন। প্রতিবার জ্বালানি গ্রহণে অল্প প্রশাসনিক ফি কাটা হয়।",
              }}
            />
            <Step
              n={3}
              title={{ en: "Refuel at any NSFS pump", bn: "যে কোনো পাম্পে জ্বালানি নিন" }}
              desc={{
                en: "Tap your NFC card, show the QR, or simply dictate your 8-digit Card ID. Your monthly quota and wallet status are visible to you anytime in the app.",
                bn: "এনএফসি কার্ড স্পর্শ করান, কিউআর দেখান, বা ৮-অঙ্কের কার্ড আইডি বলুন। আপনার মাসিক কোটা ও ওয়ালেট স্ট্যাটাস অ্যাপে যে কোনো সময় দেখুন।",
              }}
            />
          </div>
        </div>
      </section>

      {/* ── News ──────────────────────────────────────────────── */}
      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionHeader
              kicker={{ en: "News & Press", bn: "সংবাদ" }}
              title={{ en: "Latest from NSFS", bn: "এনএসএফএস থেকে সর্বশেষ" }}
            />
            <Link href="#" className="inline-flex items-center gap-1 text-sm font-medium text-[#006A4E] hover:underline">
              {t({ en: "All news", bn: "সকল সংবাদ" })} <ChevronRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {NEWS.map((n, i) => {
              const Icon = [Newspaper, Fuel, ShieldCheck][i % 3];
              return (
                <article key={i} className="group flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm hover:shadow-md">
                  <div className="relative flex aspect-[16/9] items-center justify-center bg-gradient-to-br from-[#006A4E] via-emerald-700 to-emerald-500">
                    <div
                      aria-hidden
                      className="absolute inset-0 opacity-[0.12]"
                      style={{
                        backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
                        backgroundSize: "16px 16px",
                      }}
                    />
                    <Icon className="relative h-12 w-12 text-white/85" />
                    <div className="absolute bottom-2 left-3 rounded bg-white/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white backdrop-blur">
                      NSFS · Press
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Calendar className="h-3 w-3" />
                      {n.date}
                      <span className="opacity-50">·</span>
                      <span>{n.minutes} min read</span>
                    </div>
                    <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900 group-hover:text-[#006A4E]">
                      {t(n.title)}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{t(n.excerpt)}</p>
                    <Link href="#" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#006A4E] hover:underline">
                      {t({ en: "Read more", bn: "বিস্তারিত" })} <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Citizen charter band ──────────────────────────────── */}
      <section id="charter" className="bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <SectionHeader
            kicker={{ en: "Citizen Charter", bn: "নাগরিক সনদ" }}
            title={{ en: "What we promise — and how fast", bn: "আমাদের প্রতিশ্রুতি — এবং সেবার সময়" }}
          />
          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
            <Charter title={{ en: "Digital Fuel Pass", bn: "ডিজিটাল পাস" }} time={{ en: "Instant", bn: "তাৎক্ষণিক" }} />
            <Charter title={{ en: "NFC Card delivery", bn: "এনএফসি কার্ড ডেলিভারি" }} time={{ en: "≤ 7 days", bn: "≤ ৭ দিন" }} />
            <Charter title={{ en: "Wallet top-up", bn: "ওয়ালেট রিচার্জ" }} time={{ en: "Real-time", bn: "তাৎক্ষণিক" }} />
            <Charter title={{ en: "Complaint resolution", bn: "অভিযোগ নিষ্পত্তি" }} time={{ en: "≤ 7 days", bn: "≤ ৭ দিন" }} />
            <Charter title={{ en: "Helpline 16xxx", bn: "হেল্পলাইন ১৬xxx" }} time={{ en: "24×7", bn: "২৪/৭" }} />
          </div>
        </div>
      </section>

      {/* ── Awareness ─────────────────────────────────────────── */}
      <section className="bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <div className="flex flex-col items-start gap-3 rounded-lg border border-amber-300/60 bg-amber-50 p-5 md:flex-row md:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-amber-200 text-amber-900">
              <Megaphone className="h-5 w-5" />
            </div>
            <div className="flex-1 text-sm text-amber-900">
              <div className="font-semibold">{t({ en: "Stay safe online", bn: "অনলাইনে সচেতন থাকুন" })}</div>
              <p className="mt-1 leading-relaxed">
                {t({
                  en: "NSFS will never ask for your wallet OTP via phone or SMS. Beware of fake \"verification\" links — only use this site under .gov.bd.",
                  bn: "এনএসএফএস কখনোই ফোন বা এসএমএসে আপনার ওয়ালেট ওটিপি চাইবে না। ভুয়া \"যাচাই\" লিঙ্ক থেকে সাবধান — শুধু .gov.bd ডোমেইন ব্যবহার করুন।",
                })}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Important Links (horizontal, no thumbnails) ───────── */}
      <section id="ministries" className="border-y border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto max-w-7xl px-4 md:px-6">
          <SectionHeader
            kicker={{ en: "Important Links", bn: "গুরুত্বপূর্ণ লিঙ্ক" }}
            title={{ en: "Related Government Portals", bn: "সম্পর্কিত সরকারি পোর্টাল" }}
          />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { host: "bangladesh.gov.bd", label: { en: "Government Portal", bn: "সরকারি পোর্টাল" } },
              { host: "emrd.gov.bd", label: { en: "EMRD", bn: "জ্বালানি বিভাগ" } },
              { host: "bpc.gov.bd", label: { en: "BPC", bn: "বিপিসি" } },
              { host: "brta.gov.bd", label: { en: "BRTA", bn: "বিআরটিএ" } },
              { host: "nidw.gov.bd", label: { en: "NID Wallet", bn: "এনআইডি ওয়ালেট" } },
            ].map((l) => (
              <Link
                key={l.host}
                href={`https://${l.host}`}
                target="_blank"
                rel="noopener"
                className="flex items-center gap-3 rounded-md border border-slate-200 bg-white px-4 py-3 text-sm transition hover:border-[#006A4E] hover:shadow-sm"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded bg-[#006A4E]/10 text-xs font-bold text-[#006A4E]">
                  <Globe2 className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-medium text-slate-900">{t(l.label)}</div>
                  <div className="text-[10px] text-slate-500">{l.host}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA strip ─────────────────────────────────────────── */}
      <section className="bg-[#006A4E] py-10 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 md:flex-row md:px-6">
          <div>
            <h3 className="text-2xl font-semibold leading-tight">
              {t({ en: "Create your Fuel Pass today", bn: "আপনার ফুয়েল পাস তৈরি করুন · আজই" })}
            </h3>
            <p className="mt-1 text-sm text-emerald-100">
              {t({
                en: "Free digital pass — NFC card optional.",
                bn: "ডিজিটাল পাস বিনামূল্যে — এনএফসি কার্ড ঐচ্ছিক।",
              })}
            </p>
          </div>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-md bg-[#F42A41] px-6 py-3 text-sm font-semibold hover:bg-[#D81B30]"
          >
            {t({ en: "Apply now", bn: "আবেদন করুন" })} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <GovFooter />
    </div>
  );
}

/* ─── Local pieces ────────────────────────────────────────── */

function SectionHeader({
  kicker, title, subtitle,
}: {
  kicker: Bilingual; title: Bilingual; subtitle?: Bilingual;
}) {
  const { t } = useLanguage();
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="h-px w-8 bg-[#F42A41]" />
        <span className="text-xs font-semibold uppercase tracking-wider text-[#F42A41]">{t(kicker)}</span>
      </div>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">{t(title)}</h2>
      {subtitle && <p className="mt-2 max-w-2xl text-sm text-slate-600">{t(subtitle)}</p>}
    </div>
  );
}

function ServiceTile({
  icon: Icon, title, href,
}: {
  icon: React.ComponentType<{ className?: string }>; title: Bilingual; href: string;
}) {
  const { t } = useLanguage();
  return (
    <Link
      href={href}
      className="group flex flex-col items-start gap-2 rounded-lg border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#006A4E] hover:shadow-md"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#006A4E]/10 text-[#006A4E]">
        <Icon className="h-5 w-5" />
      </div>
      <div className="text-sm font-semibold text-slate-900 group-hover:text-[#006A4E]">{t(title)}</div>
    </Link>
  );
}

function Stat({
  icon: Icon, figure, caption,
}: {
  icon: React.ComponentType<{ className?: string }>; figure: string; caption: string;
}) {
  return (
    <div className="flex items-center gap-3 px-3 py-2 first:pl-0">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#006A4E]/10 text-[#006A4E]">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <div className="text-xl font-bold text-[#006A4E] md:text-2xl">{figure}</div>
        <div className="text-xs text-slate-600">{caption}</div>
      </div>
    </div>
  );
}

function Hotline({ name, num, bn }: { name: string; num: string; bn: string }) {
  const { lang } = useLanguage();
  return (
    <Link
      href={`tel:${num}`}
      className="flex items-center gap-2 rounded-md bg-white/10 px-3 py-1.5 text-sm font-medium ring-1 ring-white/20 hover:bg-white/20"
    >
      <span className="text-[10px] uppercase opacity-80">{name}</span>
      <span className="font-bold tracking-wider">{lang === "bn" ? bn : num}</span>
    </Link>
  );
}

function Step({ n, title, desc }: { n: number; title: Bilingual; desc: Bilingual }) {
  const { t } = useLanguage();
  return (
    <div className="relative rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="absolute -top-3 left-5 flex h-7 w-7 items-center justify-center rounded-full bg-[#F42A41] text-xs font-bold text-white shadow">
        {n}
      </div>
      <h3 className="mt-1 text-base font-semibold text-slate-900">{t(title)}</h3>
      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{t(desc)}</p>
    </div>
  );
}

function Charter({ title, time }: { title: Bilingual; time: Bilingual }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 text-center shadow-sm">
      <div className="text-2xl font-bold text-[#006A4E]">{t(time)}</div>
      <div className="mt-2 text-sm font-medium text-slate-700">{t(title)}</div>
    </div>
  );
}

const FALLBACK_NOTICES: NoticeItem[] = [
  {
    day: "23",
    month: "APR",
    title: { en: "Phase-1 pilot expanded to Cumilla & Bogura districts", bn: "প্রথম পর্যায়ের পাইলট কুমিল্লা ও বগুড়া জেলায় সম্প্রসারিত" },
    tag: { en: "New", bn: "নতুন" },
    tagTone: "bg-[#F42A41]/10 text-[#F42A41]",
  },
  {
    day: "18",
    month: "APR",
    title: { en: "Per-refuel administrative fee gazette notice 2026/04/137", bn: "প্রজ্ঞাপন · প্রতিবার জ্বালানি গ্রহণে প্রশাসনিক ফি" },
    tag: { en: "Gazette", bn: "প্রজ্ঞাপন" },
    tagTone: "bg-blue-100 text-blue-700",
  },
  {
    day: "10",
    month: "APR",
    title: { en: "Online application for farming-fuel quota now available", bn: "কৃষি কোটার জন্য অনলাইন আবেদন চালু" },
    tag: undefined,
    tagTone: "",
  },
  {
    day: "02",
    month: "APR",
    title: { en: "NSFS Helpline 16xxx working hours expanded to 24/7", bn: "হেল্পলাইন ১৬xxx ২৪ ঘণ্টা চালু" },
    tag: undefined,
    tagTone: "",
  },
  {
    day: "28",
    month: "MAR",
    title: { en: "Citizen Charter v1.0 published — service-time commitments", bn: "নাগরিক সনদ v১.০ প্রকাশিত" },
    tag: { en: "Charter", bn: "সনদ" },
    tagTone: "bg-emerald-100 text-emerald-700",
  },
];

const NEWS = [
  {
    date: "21 April 2026",
    minutes: 4,
    title: { en: "1.2 lakh new digital Fuel Passes issued in March", bn: "মার্চে ১.২ লাখ নতুন ডিজিটাল ফুয়েল পাস ইস্যু" },
    excerpt: {
      en: "The Ministry of Power, Energy & Mineral Resources reports steady citizen adoption of the National Smart Fuel System.",
      bn: "বিদ্যুৎ, জ্বালানি ও খনিজ সম্পদ মন্ত্রণালয় জানায় — জাতীয় স্মার্ট জ্বালানি ব্যবস্থায় নাগরিকদের অংশগ্রহণ বাড়ছে।",
    },
  },
  {
    date: "12 April 2026",
    minutes: 3,
    title: { en: "How farmers can apply for irrigation fuel quota online", bn: "কৃষকরা কীভাবে অনলাইনে সেচ-জ্বালানি কোটার আবেদন করবেন" },
    excerpt: {
      en: "A short guide to applying with your land record (khatian) and getting Upazila Agriculture Officer approval.",
      bn: "খতিয়ান নিয়ে কীভাবে আবেদন করবেন এবং উপজেলা কৃষি কর্মকর্তার অনুমোদন পাবেন — সংক্ষিপ্ত গাইড।",
    },
  },
  {
    date: "01 April 2026",
    minutes: 5,
    title: { en: "How to verify your NSFS Fuel Card is genuine", bn: "এনএসএফএস ফুয়েল কার্ডের সত্যতা যাচাইয়ের পদ্ধতি" },
    excerpt: {
      en: "Spot counterfeit cards, protect your wallet OTP, and report misuse via the in-app complaint flow.",
      bn: "ভুয়া কার্ড চেনা, ওয়ালেট ওটিপি সুরক্ষিত রাখা এবং অপব্যবহার রিপোর্ট করার উপায়।",
    },
  },
] as const;

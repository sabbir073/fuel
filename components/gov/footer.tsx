"use client";

import Link from "next/link";
import { Phone, Mail, MapPin, Facebook, Youtube } from "lucide-react";
import { GovEmblem } from "./emblem";
import { useLanguage } from "@/lib/i18n";

export function GovFooter() {
  const { t } = useLanguage();

  return (
    <footer className="bg-[#0E3A28] text-slate-200">
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <GovEmblem size={48} />
              <div className="leading-tight">
                <div className="text-xs uppercase tracking-wider text-slate-300">
                  {t({ en: "Government of", bn: "গণপ্রজাতন্ত্রী" })}
                </div>
                <div className="text-sm font-semibold text-white">
                  {t({ en: "Bangladesh", bn: "বাংলাদেশ সরকার" })}
                </div>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-300">
              {t({ en: "National Smart Fuel System", bn: "জাতীয় স্মার্ট জ্বালানি ব্যবস্থা" })}
              <br />
              <span className="text-xs text-slate-400">
                {t({ en: "An initiative of EMRD & BPC", bn: "জ্বালানি বিভাগ ও বিপিসির উদ্যোগ" })}
              </span>
            </p>
            <p className="mt-3 text-xs text-slate-400">
              {t({
                en: "Energy & Mineral Resources Division\nBidyut Bhaban, Abdul Gani Road, Dhaka-1000",
                bn: "জ্বালানি ও খনিজ সম্পদ বিভাগ\nবিদ্যুৎ ভবন, আব্দুল গনি রোড, ঢাকা-১০০০",
              }).split("\n").map((s, i) => (
                <span key={i} className="block">{s}</span>
              ))}
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white">
              {t({ en: "Useful Links", bn: "দরকারি লিঙ্ক" })}
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              {[
                { en: "Citizen Charter", bn: "নাগরিক সনদ", href: "/#charter" },
                { en: "Right to Information (RTI)", bn: "তথ্য অধিকার", href: "/#rti" },
                { en: "Privacy Policy", bn: "গোপনীয়তা নীতি", href: "/#privacy" },
                { en: "Accessibility", bn: "প্রবেশগম্যতা", href: "/#accessibility" },
                { en: "Terms of Service", bn: "ব্যবহারের শর্তাবলী", href: "/#terms" },
                { en: "Sitemap", bn: "সাইটম্যাপ", href: "/#sitemap" },
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-slate-300 hover:text-white">
                    {t(link)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white">
              {t({ en: "Related Portals", bn: "সম্পর্কিত পোর্টাল" })}
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              {[
                ["Government Portal", "https://bangladesh.gov.bd"],
                ["Energy & Mineral Resources Division", "https://emrd.gov.bd"],
                ["Bangladesh Petroleum Corporation", "https://bpc.gov.bd"],
                ["BRTA", "https://brta.gov.bd"],
                ["NID Wallet (NIDW)", "https://nidw.gov.bd"],
              ].map(([label, href]) => (
                <li key={label}>
                  <Link href={href} target="_blank" rel="noopener" className="text-slate-300 hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white">
              {t({ en: "Contact", bn: "যোগাযোগ" })}
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#F42A41]" />
                <span>
                  <b>16xxx</b> · {t({ en: "24/7 helpline", bn: "২৪/৭ হেল্পলাইন" })}
                  <br />
                  <span className="text-xs text-slate-400">
                    {t({ en: "National Emergency 999", bn: "জাতীয় জরুরি ৯৯৯" })}
                  </span>
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" />
                <Link href="mailto:helpdesk@nsfs.gov.bd" className="hover:text-white">
                  helpdesk@nsfs.gov.bd
                </Link>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{t({ en: "Bidyut Bhaban, Dhaka-1000", bn: "বিদ্যুৎ ভবন, ঢাকা-১০০০" })}</span>
              </li>
            </ul>
            <div className="mt-4 flex gap-2">
              <Link href="https://facebook.com" target="_blank" aria-label="Facebook" className="flex h-8 w-8 items-center justify-center rounded-md bg-white/10 hover:bg-white/20">
                <Facebook className="h-4 w-4" />
              </Link>
              <Link href="https://youtube.com" target="_blank" aria-label="YouTube" className="flex h-8 w-8 items-center justify-center rounded-md bg-white/10 hover:bg-white/20">
                <Youtube className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 text-xs text-slate-400">
          <div className="text-center md:text-left">
            {t({
              en: "Planned & implemented by: Energy Division, BPC, a2i, BCC and BASIS.",
              bn: "পরিকল্পনা ও বাস্তবায়ন: জ্বালানি ও খনিজ সম্পদ বিভাগ, বিপিসি, এটুআই, বিসিসি ও বেসিস।",
            })}
          </div>
          <div className="mt-3 flex flex-col items-center justify-between gap-2 md:flex-row">
            <div>© 2026 Bangladesh Petroleum Corporation. {t({ en: "All rights reserved.", bn: "সর্বস্বত্ব সংরক্ষিত।" })}</div>
            <div className="flex items-center gap-4">
              <span>
                {t({ en: "Last updated:", bn: "শেষ হাল-নাগাদ:" })} 27 April 2026
              </span>
              <span className="opacity-50">|</span>
              <span>v1.0</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

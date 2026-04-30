/* eslint-disable no-console */
import { db } from "../client";
import { notices } from "../schema";
import { deterministicId, daysAgo } from "./helpers";

export async function seedNotices() {
  console.log("[10] Seeding 5 notices…");

  const data = [
    { titleEn: "Phase-1 pilot expanded to Cumilla & Bogura districts", titleBn: "প্রথম পর্যায়ের পাইলট কুমিল্লা ও বগুড়া জেলায় সম্প্রসারিত", tag: ["New", "নতুন"], days: 4 },
    { titleEn: "Per-refuel administrative fee gazette notice 2026/04/137", titleBn: "প্রজ্ঞাপন · প্রতিবার জ্বালানি গ্রহণে প্রশাসনিক ফি", tag: ["Gazette", "প্রজ্ঞাপন"], days: 9 },
    { titleEn: "Online application for farming-fuel quota now available", titleBn: "কৃষি কোটার জন্য অনলাইন আবেদন চালু", tag: null, days: 17 },
    { titleEn: "NSFS Helpline 16xxx working hours expanded to 24/7", titleBn: "হেল্পলাইন ১৬xxx ২৪ ঘণ্টা চালু", tag: null, days: 25 },
    { titleEn: "Citizen Charter v1.0 published — service-time commitments", titleBn: "নাগরিক সনদ v১.০ প্রকাশিত", tag: ["Charter", "সনদ"], days: 30 },
  ];

  const rows = data.map((d, i) => ({
    id: deterministicId(`notice:${d.titleEn.slice(0, 20)}`),
    titleEn: d.titleEn,
    titleBn: d.titleBn,
    tagEn: d.tag?.[0] ?? null,
    tagBn: d.tag?.[1] ?? null,
    publishedAt: daysAgo(d.days),
    pinned: i < 2,
  }));

  await db.insert(notices).values(rows).onConflictDoNothing({ target: notices.id });
  console.log(`  ✓ ${rows.length} notices`);
}

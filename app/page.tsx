import LandingClient, { type NoticeItem } from "./landing-client";
import { listPublishedNotices } from "@/lib/db/queries/dashboards";

const TONES = [
  "bg-[#F42A41]/10 text-[#F42A41]",
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-800",
];

export default async function HomePage() {
  let dbNotices: any[] = [];
  try {
    dbNotices = await listPublishedNotices(8);
  } catch {
    // If the DB call fails (e.g. during build without DATABASE_URL), fall back to seed list inside the client.
    dbNotices = [];
  }

  const notices: NoticeItem[] = dbNotices.map((n: any, i: number) => {
    const d = new Date(n.publishedAt);
    return {
      day: String(d.getDate()).padStart(2, "0"),
      month: d.toLocaleString("en-US", { month: "short" }).toUpperCase(),
      title: { en: n.titleEn, bn: n.titleBn },
      tag: n.tagEn ? { en: n.tagEn, bn: n.tagBn ?? n.tagEn } : undefined,
      tagTone: n.tagEn ? TONES[i % TONES.length] : undefined,
    };
  });

  return <LandingClient notices={notices} />;
}

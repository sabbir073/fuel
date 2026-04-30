import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Combine class names with Tailwind conflict resolution. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format BDT currency, e.g. 1234567 -> "৳ 12,34,567". */
export function bdt(n: number, opts: { compact?: boolean; bn?: boolean } = {}) {
  const formatter = new Intl.NumberFormat(opts.bn ? "bn-BD" : "en-IN", {
    maximumFractionDigits: 2,
    notation: opts.compact ? "compact" : "standard",
  });
  return `৳ ${formatter.format(n)}`;
}

/** Format litres. */
export function litres(n: number, opts: { compact?: boolean } = {}) {
  const formatter = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 1,
    notation: opts.compact ? "compact" : "standard",
  });
  return `${formatter.format(n)} L`;
}

/** Compact integer (e.g., 12345 -> "12.3K"). */
export function compact(n: number) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

/** Percentage with 1 decimal. */
export function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

/** Relative time ("3 minutes ago"). */
export function timeAgo(d: Date | string) {
  const date = typeof d === "string" ? new Date(d) : d;
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

/** Generate a random 8-digit Card ID (00000000–99999999). */
export function generateCardId() {
  return Math.floor(Math.random() * 100_000_000).toString().padStart(8, "0");
}

/** Pretty-print a Card ID with hyphen (12345678 -> "1234-5678"). */
export function formatCardId(id: string) {
  return id.replace(/^(\d{4})(\d{4})$/, "$1-$2");
}

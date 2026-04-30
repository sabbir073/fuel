import bcrypt from "bcryptjs";
import crypto from "node:crypto";

export function hashPassword(plain: string) {
  return bcrypt.hashSync(plain, 10);
}

export function nidHash(nid: string) {
  return crypto.createHash("sha256").update(nid).digest("hex");
}

export function deterministicId(seed: string) {
  // Stable UUID-shape from a string seed — useful for idempotent inserts.
  const h = crypto.createHash("sha256").update(seed).digest("hex");
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    "4" + h.slice(13, 16),
    "8" + h.slice(17, 20),
    h.slice(20, 32),
  ].join("-");
}

export const DEMO_PASSWORD = "nsfs-2026";

export function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

export function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

export function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

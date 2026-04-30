/* eslint-disable no-console */
import "./bootstrap-env";

import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { readdir, readFile } from "node:fs/promises";

const directUrl = process.env.DIRECT_URL;
if (!directUrl) throw new Error("DIRECT_URL is required for migrations");

async function main() {
  console.log("⏳ Connecting to Postgres (DIRECT)…");
  const sql = postgres(directUrl!, { max: 1 });
  const db = drizzle(sql);

  console.log("⏳ Running drizzle migrations…");
  await migrate(db, { migrationsFolder: "./db/migrations" });
  console.log("✓ Drizzle migrations applied.");

  // Apply hand-authored SQL files (RLS policies, views) idempotently
  const postFiles = [
    "0001_rls_policies.sql",
    "0002_views.sql",
    "0003_quota_overrides.sql",
    "0004_signup_address_otp.sql",
  ];
  const dir = "./db/migrations";
  const present = new Set(await readdir(dir));
  for (const f of postFiles) {
    if (!present.has(f)) {
      console.log(`  (skip ${f} — not present)`);
      continue;
    }
    console.log(`⏳ Applying ${f}…`);
    const content = await readFile(path.join(dir, f), "utf8");
    await sql.unsafe(content);
    console.log(`✓ Applied ${f}`);
  }

  await sql.end();
  console.log("✅ Migration complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});

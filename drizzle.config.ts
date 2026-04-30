import { config as loadEnv } from "dotenv";
import path from "node:path";
import type { Config } from "drizzle-kit";

// Load .env.local first (Next.js convention), then fall back to .env
loadEnv({ path: path.resolve(process.cwd(), ".env.local") });
loadEnv({ path: path.resolve(process.cwd(), ".env") });

const directUrl = process.env.DIRECT_URL;
if (!directUrl) {
  throw new Error("DIRECT_URL is required for drizzle-kit (DDL must use direct connection, not pgbouncer).");
}

export default {
  schema: "./db/schema/index.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: directUrl },
  verbose: true,
  strict: true,
} satisfies Config;

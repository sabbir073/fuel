import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// IMPORTANT: never import this file from client components or browser code.
// Drizzle bypasses RLS (it connects as the postgres role); use only in
// server actions, API routes, server components, and seed/migration scripts.

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");

/** Runtime client — connects via Supabase pgbouncer (port 6543).
 *  `prepare: false` is mandatory for transaction-mode pooling. */
const client = postgres(url, {
  prepare: false,
  max: 10,
  idle_timeout: 20,
});

export const db = drizzle(client, { schema });
export { schema };

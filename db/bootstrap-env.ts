/** Side-effect module — loads env vars BEFORE any other module is imported.
 *  Always import this FIRST in scripts (seed, migrate, reset). */
import { config as loadEnv } from "dotenv";
import path from "node:path";

loadEnv({ path: path.resolve(process.cwd(), ".env.local") });
loadEnv({ path: path.resolve(process.cwd(), ".env") });

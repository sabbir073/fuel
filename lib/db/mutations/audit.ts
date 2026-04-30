import crypto from "node:crypto";
import { desc, sql } from "drizzle-orm";
import { auditEvents } from "@/db/schema";
import type { db as DB } from "@/db/client";

const AUDIT_KEY = process.env.AUTH_SECRET || "nsfs-dev-secret";

export type AuditInput = {
  actorUserId: string | null;
  actorRole?: string | null;
  action: string;
  resource: string;
  targetId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
};

function sha256(s: string) {
  return crypto.createHash("sha256").update(s).digest("hex");
}

function hmac(s: string) {
  return crypto.createHmac("sha256", AUDIT_KEY).update(s).digest("hex");
}

/** Append a signed audit_events row inside the given transaction.
 *  Computes prev_hash chain + HMAC signature deterministically. */
export async function writeAuditEvent(
  tx: typeof DB | any,
  input: AuditInput,
) {
  const prev = await tx
    .select({ signature: auditEvents.signature })
    .from(auditEvents)
    .orderBy(desc(auditEvents.createdAt))
    .limit(1);
  const prevHash = prev[0]?.signature ?? "GENESIS";

  const before = input.before ?? null;
  const after = input.after ?? null;
  const beforeHash = before ? sha256(JSON.stringify(before)) : null;
  const afterHash = after ? sha256(JSON.stringify(after)) : null;
  const createdAt = new Date();
  const sigInput = [
    prevHash,
    input.actorUserId ?? "",
    input.action,
    input.resource,
    input.targetId ?? "",
    beforeHash ?? "",
    afterHash ?? "",
    createdAt.toISOString(),
  ].join("|");
  const signature = hmac(sigInput);

  await tx.insert(auditEvents).values({
    actorUserId: input.actorUserId,
    actorRole: input.actorRole ?? null,
    action: input.action,
    resource: input.resource,
    targetId: input.targetId ?? null,
    beforeJson: before as any,
    afterJson: after as any,
    beforeHash,
    afterHash,
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null,
    prevHash,
    signature,
    createdAt,
  });
}

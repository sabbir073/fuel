import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ROLE_TIER, hasPermission } from "@/lib/auth/rbac";
import type { DashboardTier, RoleCode } from "@/lib/types";

/** Server-side guard for tier-scoped layouts.
 *  - If unauthenticated → /login.
 *  - If the user's `activeRole` belongs to a different tier → redirect to that tier.
 *
 *  Use in tier layouts:
 *    `await requireTier("admin");`
 */
export async function requireTier(tier: DashboardTier) {
  const session = await auth();
  const role = session?.user?.activeRole as RoleCode | undefined;
  if (!role) {
    redirect(`/login?from=/${tier}`);
  }
  const userTier = ROLE_TIER[role];
  if (userTier !== tier) {
    redirect(`/${userTier}`);
  }
  return session!;
}

/** Permission gate for a Server Component. Reads DB-driven permissions
 *  from the JWT (with seed-map fallback). Redirects to /login on failure. */
export async function requirePermission(perm: string) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!hasPermission(session, perm)) redirect("/login?denied=" + encodeURIComponent(perm));
  return session;
}

/** Boolean check — for inline conditional rendering. */
export async function checkPermission(perm: string): Promise<boolean> {
  const session = await auth();
  if (!session?.user) return false;
  return hasPermission(session, perm);
}

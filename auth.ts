import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { SupabaseAdapter } from "@auth/supabase-adapter";
import bcrypt from "bcryptjs";
import { eq, or, and, gt, sql, isNull, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { users, userRoles, roles, rolePermissions, permissions } from "@/db/schema";
import type { RoleCode } from "@/lib/types";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      roles: RoleCode[];
      /** Union of every permission code the user has across their assigned roles.
       *  Loaded from DB at sign-in. Source of truth for runtime authorization. */
      permissions: string[];
      cardId8?: string;
      activeRole?: RoleCode;
    } & DefaultSession["user"];
  }
}

/** Load permission codes from the DB for the given role IDs. Returns the
 *  union as a deduped string[] suitable for baking into the JWT. */
async function loadPermissionsForRoles(roleIds: string[]): Promise<string[]> {
  if (roleIds.length === 0) return [];
  const rows = await db
    .select({ code: permissions.code })
    .from(rolePermissions)
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(inArray(rolePermissions.roleId, roleIds));
  return Array.from(new Set(rows.map((r) => r.code)));
}

/** Re-load roles + permissions for a user — used when the JWT needs a refresh
 *  after an admin grants/revokes a role or edits role-permissions. */
async function loadPermissionsForUser(userId: string): Promise<{ roles: RoleCode[]; permissions: string[] }> {
  const rs = await db
    .select({ id: roles.id, code: roles.code })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(
      eq(userRoles.userId, userId),
      or(isNull(userRoles.expiresAt), gt(userRoles.expiresAt, new Date())),
    ));
  const roleCodes = rs.map((r) => r.code) as RoleCode[];
  const roleIds = rs.map((r) => r.id);
  const perms = await loadPermissionsForRoles(roleIds);
  return { roles: roleCodes, permissions: perms };
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseConfigured = !!(supabaseUrl && supabaseServiceKey && supabaseServiceKey.length > 10);

const authSecret =
  process.env.AUTH_SECRET ||
  (process.env.NODE_ENV !== "production"
    ? "nsfs-dev-secret-do-not-use-in-production-replace-via-npx-auth-secret"
    : undefined);

if (!authSecret && process.env.NODE_ENV === "production") {
  console.error("[NSFS] AUTH_SECRET is not set — Auth.js will fail. Run `npx auth secret`.");
}

function normalizeIdentifier(raw: string) {
  const s = raw.trim();
  if (!s) return null;
  if (s.includes("@")) return { kind: "email" as const, value: s.toLowerCase() };
  // strip leading 0 / +880 prefix variations
  const digits = s.replace(/[^\d+]/g, "");
  if (/^\+880\d{10}$/.test(digits)) return { kind: "phone" as const, value: digits };
  if (/^880\d{10}$/.test(digits)) return { kind: "phone" as const, value: "+" + digits };
  if (/^0\d{10}$/.test(digits)) return { kind: "phone" as const, value: "+88" + digits };
  if (/^\d{10}$/.test(digits)) return { kind: "phone" as const, value: "+880" + digits };
  return { kind: "unknown" as const, value: s };
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  secret: authSecret,
  adapter: supabaseConfigured
    ? SupabaseAdapter({ url: supabaseUrl!, secret: supabaseServiceKey! })
    : undefined,
  session: { strategy: "jwt" },
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "NSFS Login",
      credentials: {
        identifier: { label: "NID / Phone / Email", type: "text" },
        password: { label: "Password", type: "password" },
        role: { label: "Role", type: "text" },
      },
      async authorize(credentials) {
        const id = normalizeIdentifier(String(credentials?.identifier ?? ""));
        const password = String(credentials?.password ?? "");
        const requestedRole = (credentials?.role as RoleCode) || undefined;
        if (!id || !password) return null;

        // Look up user by email or phone
        const where =
          id.kind === "email"
            ? eq(users.email, id.value)
            : id.kind === "phone"
              ? eq(users.phone, id.value)
              : or(eq(users.email, id.value), eq(users.phone, id.value));

        const found = await db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            phone: users.phone,
            passwordHash: users.passwordHash,
            status: users.status,
          })
          .from(users)
          .where(where!)
          .limit(1);

        const u = found[0];
        if (!u || u.status === "disabled" || !u.passwordHash) return null;
        const ok = await bcrypt.compare(password, u.passwordHash);
        if (!ok) return null;

        // Load user roles + role IDs (so we can fetch permissions next)
        const rs = await db
          .select({ id: roles.id, code: roles.code })
          .from(userRoles)
          .innerJoin(roles, eq(roles.id, userRoles.roleId))
          .where(
            and(
              eq(userRoles.userId, u.id),
              or(isNull(userRoles.expiresAt), gt(userRoles.expiresAt, new Date())),
            ),
          );

        const roleCodes = rs.map((r) => r.code) as RoleCode[];
        const roleIds = rs.map((r) => r.id);
        if (roleCodes.length === 0) return null;
        const activeRole: RoleCode = requestedRole && roleCodes.includes(requestedRole)
          ? requestedRole
          : roleCodes[0];

        // Load DB-driven permissions and bake into the user object — JWT callback
        // copies them into the token, session callback exposes them on session.user.
        const userPermissions = await loadPermissionsForRoles(roleIds);

        return {
          id: u.id,
          name: u.name ?? u.email ?? u.phone ?? "User",
          email: u.email ?? undefined,
          roles: roleCodes,
          activeRole,
          permissions: userPermissions,
        } as any;
      },
    }),
    ...(process.env.GOOGLE_CLIENT_ID
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          }),
        ]
      : []),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      const t = token as Record<string, unknown>;
      if (user) {
        const u = user as {
          id: string; roles?: RoleCode[]; activeRole?: RoleCode; permissions?: string[];
        };
        t.id = u.id;
        const userRolesArr = u.roles ?? (["vehicle_owner"] as RoleCode[]);
        t.roles = userRolesArr;
        t.activeRole = u.activeRole ?? userRolesArr[0];
        t.permissions = u.permissions ?? [];
      }
      if (trigger === "update" && (session as { activeRole?: RoleCode })?.activeRole) {
        t.activeRole = (session as { activeRole: RoleCode }).activeRole;
      }
      // Allow downstream code to force a permissions refresh by calling
      // `useSession().update({ refreshPermissions: true })`. Useful right after
      // an admin grants the user a new role/permission.
      if (trigger === "update" && (session as { refreshPermissions?: boolean })?.refreshPermissions && t.id) {
        const refreshed = await loadPermissionsForUser(t.id as string);
        t.roles = refreshed.roles;
        t.permissions = refreshed.permissions;
      }
      return t as typeof token;
    },
    async session({ session, token }) {
      const t = token as Record<string, unknown>;
      session.user.id = t.id as string;
      session.user.roles = (t.roles as RoleCode[]) ?? [];
      session.user.permissions = (t.permissions as string[]) ?? [];
      session.user.activeRole = t.activeRole as RoleCode | undefined;
      return session;
    },
    authorized({ auth }) {
      return !!auth?.user;
    },
  },
});

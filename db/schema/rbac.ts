import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, primaryKey, jsonb, index,
} from "drizzle-orm/pg-core";
import { scopeTypeEnum } from "./enums";
import { users } from "./identity";

export const roles = pgTable("roles", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  code: text("code").unique().notNull(),
  name: text("name").notNull(),
  scopeType: scopeTypeEnum("scope_type").default("national").notNull(),
  parentRoleId: text("parent_role_id"),
  description: text("description"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
});

export const permissions = pgTable("permissions", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  code: text("code").unique().notNull(),
  resource: text("resource").notNull(),
  action: text("action").notNull(),
  description: text("description"),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: text("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    conditions: jsonb("conditions_json"),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.roleId, t.permissionId] }),
  }),
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    scopeDistrict: text("scope_district"),
    scopeUpazila: text("scope_upazila"),
    scopePumpId: text("scope_pump_id"),
    scopeDepotId: text("scope_depot_id"),
    grantedBy: text("granted_by").references(() => users.id, { onDelete: "set null" }),
    grantedAt: timestamp("granted_at", { withTimezone: true }).default(sql`now()`).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => ({
    userIdx: index("user_roles_user_idx").on(t.userId),
    roleIdx: index("user_roles_role_idx").on(t.roleId),
  }),
);

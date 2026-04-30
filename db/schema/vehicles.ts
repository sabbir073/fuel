import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, integer, doublePrecision, jsonb, index,
} from "drizzle-orm/pg-core";
import { users } from "./identity";
import {
  vehicleTypeEnum, vehicleStatusEnum, purposeKindEnum, purposeStatusEnum,
} from "./enums";

export const vehicles = pgTable(
  "vehicles",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    brtaRegNo: text("brta_reg_no").unique().notNull(),
    plate: text("plate").notNull(),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: vehicleTypeEnum("type").notNull(),
    engineCc: integer("engine_cc"),
    status: vehicleStatusEnum("status").default("active").notNull(),
    allowanceL: integer("allowance_l").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    ownerIdx: index("vehicles_owner_idx").on(t.ownerUserId),
  }),
);

export const purposes = pgTable(
  "purposes",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: purposeKindEnum("kind").notNull(),
    refDocUrl: text("ref_doc_url"),
    geoLat: doublePrecision("geo_lat"),
    geoLng: doublePrecision("geo_lng"),
    metadata: jsonb("metadata"),
    approvedByOfficerId: text("approved_by_officer_id").references(() => users.id, { onDelete: "set null" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),
    allowanceL: integer("allowance_l").notNull().default(0),
    validFrom: timestamp("valid_from", { withTimezone: true }),
    validTo: timestamp("valid_to", { withTimezone: true }),
    status: purposeStatusEnum("status").default("pending").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    userIdx: index("purposes_user_idx").on(t.userId),
    statusIdx: index("purposes_status_idx").on(t.status),
  }),
);

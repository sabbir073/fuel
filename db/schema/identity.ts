import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, uniqueIndex, index, integer,
  doublePrecision, jsonb,
} from "drizzle-orm/pg-core";
import {
  userStatusEnum, idBasisEnum, officeKindEnum, issuanceTerminalStatusEnum,
} from "./enums";

/** Combined Auth.js + NSFS user record. */
export const users = pgTable(
  "users",
  {
    id: text("id")
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    // Auth.js standard columns
    name: text("name"),
    email: text("email").unique(),
    emailVerified: timestamp("email_verified", { withTimezone: true }),
    image: text("image"),
    // NSFS domain
    phone: text("phone").unique(),
    nidHash: text("nid_hash"),
    birthCertHash: text("birth_cert_hash"),
    idBasis: idBasisEnum("id_basis").default("nid"),
    passwordHash: text("password_hash"),
    status: userStatusEnum("status").default("active").notNull(),
    householdId: text("household_id"),
    /** Last 4 digits of NID for safe display (e.g. "•••• 6342"). Raw NID is hashed in nid_hash. */
    nidLast4: text("nid_last4"),
    dateOfBirth: timestamp("date_of_birth", { withTimezone: true }),
    addressDivision: text("address_division"),
    addressDistrict: text("address_district"),
    addressUpazila: text("address_upazila"),
    addressArea: text("address_area"),
    addressLine: text("address_line"),
    phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
    /** Admin-set per-user quota override (litres / month). When non-null, this is
     *  the FINAL quota for the user — vehicle/purpose/default rules are ignored. */
    quotaOverrideL: integer("quota_override_l"),
    quotaOverrideReason: text("quota_override_reason"),
    quotaOverrideSetBy: text("quota_override_set_by"),
    quotaOverrideSetAt: timestamp("quota_override_set_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    nidIdx: index("users_nid_idx").on(t.nidHash),
    statusIdx: index("users_status_idx").on(t.status),
  }),
);

export const offices = pgTable(
  "offices",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    kind: officeKindEnum("kind").notNull(),
    name: text("name").notNull(),
    district: text("district"),
    upazila: text("upazila"),
    geoLat: doublePrecision("geo_lat"),
    geoLng: doublePrecision("geo_lng"),
    headUserId: text("head_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    kindGeoIdx: index("offices_kind_geo_idx").on(t.kind, t.district, t.upazila),
  }),
);

/** Short-lived phone OTP codes used during signup / phone-change. Codes are
 *  stored only as a bcrypt-style hash, never plaintext. */
export const phoneOtps = pgTable(
  "phone_otps",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    purpose: text("purpose").default("signup").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    attempts: integer("attempts").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    phoneIdx: index("phone_otps_phone_idx").on(t.phone, t.createdAt),
  }),
);

export const issuanceTerminals = pgTable("issuance_terminals", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  officeId: text("office_id")
    .notNull()
    .references(() => offices.id, { onDelete: "cascade" }),
  hsmId: text("hsm_id"),
  status: issuanceTerminalStatusEnum("status").default("active").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
});

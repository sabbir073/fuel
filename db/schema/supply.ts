import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, integer, doublePrecision, index,
} from "drizzle-orm/pg-core";
import { users } from "./identity";
import {
  pumpStatusEnum, tankerStatusEnum, dispatchStatusEnum, fuelTypeEnum,
} from "./enums";

export const depots = pgTable(
  "depots",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    bpcCode: text("bpc_code").unique().notNull(),
    name: text("name").notNull(),
    district: text("district").notNull(),
    geoLat: doublePrecision("geo_lat"),
    geoLng: doublePrecision("geo_lng"),
    managerUserId: text("manager_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
);

export const pumps = pgTable(
  "pumps",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    bpcCode: text("bpc_code").unique().notNull(),
    name: text("name").notNull(),
    ownerUserId: text("owner_user_id").references(() => users.id, { onDelete: "set null" }),
    district: text("district").notNull(),
    upazila: text("upazila").notNull(),
    geoLat: doublePrecision("geo_lat"),
    geoLng: doublePrecision("geo_lng"),
    tabletDeviceId: text("tablet_device_id"),
    status: pumpStatusEnum("status").default("active").notNull(),
    complianceScore: integer("compliance_score").default(100).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    districtIdx: index("pumps_district_idx").on(t.district, t.upazila),
    statusIdx: index("pumps_status_idx").on(t.status),
  }),
);

export const tankers = pgTable("tankers", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  plate: text("plate").unique().notNull(),
  capacityL: integer("capacity_l").notNull(),
  gpsDeviceId: text("gps_device_id").unique(),
  currentAssignmentId: text("current_assignment_id"),
  status: tankerStatusEnum("status").default("idle").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
});

export const depotDispatches = pgTable(
  "depot_dispatches",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    depotId: text("depot_id")
      .notNull()
      .references(() => depots.id, { onDelete: "cascade" }),
    tankerId: text("tanker_id")
      .notNull()
      .references(() => tankers.id, { onDelete: "cascade" }),
    pumpId: text("pump_id")
      .notNull()
      .references(() => pumps.id, { onDelete: "cascade" }),
    fuelType: fuelTypeEnum("fuel_type").notNull(),
    volumeL: integer("volume_l").notNull(),
    arcCode: text("arc_code").unique().notNull(),
    dispatchedAt: timestamp("dispatched_at", { withTimezone: true }).default(sql`now()`).notNull(),
    expectedArrivalAt: timestamp("expected_arrival_at", { withTimezone: true }),
    status: dispatchStatusEnum("status").default("loading").notNull(),
  },
  (t) => ({
    statusIdx: index("dispatches_status_idx").on(t.status),
    tankerIdx: index("dispatches_tanker_idx").on(t.tankerId),
  }),
);

export const pumpReceipts = pgTable("pump_receipts", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  dispatchId: text("dispatch_id")
    .notNull()
    .references(() => depotDispatches.id, { onDelete: "cascade" }),
  pumpId: text("pump_id")
    .notNull()
    .references(() => pumps.id, { onDelete: "cascade" }),
  receivedVolumeL: integer("received_volume_l").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).default(sql`now()`).notNull(),
  photoPreUrl: text("photo_pre_url"),
  photoPostUrl: text("photo_post_url"),
  signedByUserId: text("signed_by_user_id").references(() => users.id, { onDelete: "set null" }),
});

/** Append-only — partition later. */
export const tankerGpsPings = pgTable(
  "tanker_gps_pings",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    tankerId: text("tanker_id")
      .notNull()
      .references(() => tankers.id, { onDelete: "cascade" }),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    speed: doublePrecision("speed"),
    heading: doublePrecision("heading"),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
  },
  (t) => ({
    tankerCapturedIdx: index("tanker_gps_tanker_captured_idx").on(t.tankerId, t.capturedAt),
  }),
);

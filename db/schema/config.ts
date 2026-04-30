import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, doublePrecision, jsonb, boolean,
} from "drizzle-orm/pg-core";
import { users } from "./identity";

/** Singleton config row (PK = 'singleton'). */
export const systemConfig = pgTable("system_config", {
  id: text("id").primaryKey(), // 'singleton'
  perRefuelFeeBdt: doublePrecision("per_refuel_fee_bdt").default(0.10).notNull(),
  feeAllocation: jsonb("fee_allocation").notNull(), // { treasury, pump, om }
  printedCardPrice: doublePrecision("printed_card_price").default(50).notNull(),
  nfcCardPrice: doublePrecision("nfc_card_price").default(500).notNull(),
  nfcReplacementFirst: doublePrecision("nfc_replacement_first").default(200).notNull(),
  nfcReplacementSubsequent: doublePrecision("nfc_replacement_subsequent").default(500).notNull(),
  expressCourier: doublePrecision("express_courier").default(200).notNull(),
  birthCertCardPrice: doublePrecision("birth_cert_card_price").default(100).notNull(),
  vehicleAllowances: jsonb("vehicle_allowances").notNull(), // map by VehicleType
  purposeFormulas: jsonb("purpose_formulas").notNull(),
  anomalyThresholds: jsonb("anomaly_thresholds").notNull(),
  reconFlagPct: doublePrecision("recon_flag_pct").default(0.3).notNull(),
  reconSuspendPct: doublePrecision("recon_suspend_pct").default(1.0).notNull(),
  inspectorCoveragePctPerDay: doublePrecision("inspector_coverage_pct_per_day").default(20).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  updatedBy: text("updated_by").references(() => users.id, { onDelete: "set null" }),
});

export const pricingHistory = pgTable("pricing_history", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  field: text("field").notNull(),
  beforeValue: jsonb("before_value"),
  afterValue: jsonb("after_value"),
  reason: text("reason"),
  changedBy: text("changed_by").references(() => users.id, { onDelete: "set null" }),
  changedAt: timestamp("changed_at", { withTimezone: true }).default(sql`now()`).notNull(),
});

export const notices = pgTable("notices", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  titleEn: text("title_en").notNull(),
  titleBn: text("title_bn").notNull(),
  bodyEn: text("body_en"),
  bodyBn: text("body_bn"),
  tagEn: text("tag_en"),
  tagBn: text("tag_bn"),
  pdfUrl: text("pdf_url"),
  publishedAt: timestamp("published_at", { withTimezone: true }).default(sql`now()`).notNull(),
  pinned: boolean("pinned").default(false).notNull(),
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
});

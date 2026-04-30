import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, integer, doublePrecision, jsonb, index,
} from "drizzle-orm/pg-core";
import { users } from "./identity";
import { fuelCards } from "./cards";
import { pumps } from "./supply";
import {
  entryMethodEnum, saleStatusEnum, quotaStatusEnum, fuelTypeEnum,
} from "./enums";

export const sales = pgTable(
  "sales",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    clientUuid: text("client_uuid").unique().notNull(), // idempotency key
    pumpId: text("pump_id")
      .notNull()
      .references(() => pumps.id, { onDelete: "restrict" }),
    employeeId: text("employee_id").references(() => users.id, { onDelete: "set null" }),
    fuelCardId: text("fuel_card_id")
      .notNull()
      .references(() => fuelCards.id, { onDelete: "restrict" }),
    cardId8Snapshot: text("card_id_8_snapshot").notNull(),
    entryMethod: entryMethodEnum("entry_method").notNull(),
    chipUid: text("chip_uid"),
    sunCounter: integer("sun_counter"),
    fuelType: fuelTypeEnum("fuel_type").notNull(),
    litres: doublePrecision("litres").notNull(),
    takaCharged: doublePrecision("taka_charged").notNull(),
    takaSubsidyEstimate: doublePrecision("taka_subsidy_estimate").default(0).notNull(),
    feeTaka: doublePrecision("fee_taka").default(0.10).notNull(),
    status: saleStatusEnum("status").default("recorded").notNull(),
    quotaStatus: quotaStatusEnum("quota_status").default("within").notNull(),
    dispensedAt: timestamp("dispensed_at", { withTimezone: true }).default(sql`now()`).notNull(),
    syncedAt: timestamp("synced_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    pumpDispensedIdx: index("sales_pump_dispensed_idx").on(t.pumpId, t.dispensedAt),
    cardIdx: index("sales_card_idx").on(t.fuelCardId, t.dispensedAt),
  }),
);

export const jerryCanSaleEvidence = pgTable("jerry_can_sale_evidence", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  saleId: text("sale_id")
    .notNull()
    .references(() => sales.id, { onDelete: "cascade" }),
  photoUrl: text("photo_url").notNull(),
  exif: jsonb("exif_json"),
});

export const subsidyDisbursements = pgTable("subsidy_disbursements", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  saleId: text("sale_id")
    .notNull()
    .references(() => sales.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  amountTaka: doublePrecision("amount_taka").notNull(),
  mfsProvider: text("mfs_provider"),
  mfsTxnId: text("mfs_txn_id"),
  status: text("status").default("pending").notNull(),
  disbursedAt: timestamp("disbursed_at", { withTimezone: true }),
});

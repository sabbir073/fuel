import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, integer, doublePrecision, jsonb, index,
} from "drizzle-orm/pg-core";
import { users } from "./identity";
import { fuelCards } from "./cards";
import { walletEventKindEnum } from "./enums";

export const wallets = pgTable(
  "wallets",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    balanceTaka: doublePrecision("balance_taka").default(0).notNull(),
    version: integer("version").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
);

/** Append-only ledger for every wallet movement. */
export const walletEvents = pgTable(
  "wallet_events",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    walletId: text("wallet_id")
      .notNull()
      .references(() => wallets.id, { onDelete: "cascade" }),
    deltaTaka: doublePrecision("delta_taka").notNull(),
    kind: walletEventKindEnum("kind").notNull(),
    refId: text("ref_id"),
    refType: text("ref_type"),
    metadata: jsonb("metadata"),
    prevHash: text("prev_hash"),
    signature: text("signature"),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    walletIdx: index("wallet_events_wallet_idx").on(t.walletId, t.createdAt),
  }),
);

/** Per-card monthly quota snapshot. */
export const quotaStates = pgTable(
  "quota_states",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    cardId: text("card_id")
      .notNull()
      .references(() => fuelCards.id, { onDelete: "cascade" }),
    period: text("period").default("monthly").notNull(),
    allowanceLTotal: integer("allowance_l_total").notNull(),
    usedL: doublePrecision("used_l").default(0).notNull(),
    exceededL: doublePrecision("exceeded_l").default(0).notNull(),
    periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
    periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    cardPeriodIdx: index("quota_states_card_period_idx").on(t.cardId, t.periodStart),
  }),
);

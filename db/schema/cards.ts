import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, boolean, integer, jsonb, index,
} from "drizzle-orm/pg-core";
import { users } from "./identity";
import { offices } from "./identity";
import { cardStateEnum, cardOrderStatusEnum, cardOrderKindEnum, cardRequestKindEnum, cardRequestStatusEnum } from "./enums";

export const fuelCards = pgTable(
  "fuel_cards",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    cardId8: text("card_id_8").unique().notNull(), // ^[0-9]{8}$
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    hasNfc: boolean("has_nfc").default(false).notNull(),
    hasPrinted: boolean("has_printed").default(false).notNull(),
    nfcChipUid: text("nfc_chip_uid"),
    nfcSignedPayload: text("nfc_signed_payload"),
    issuerKeyId: text("issuer_key_id"),
    state: cardStateEnum("state").default("active").notNull(),
    stateReason: text("state_reason"),
    stateChangedAt: timestamp("state_changed_at", { withTimezone: true }).default(sql`now()`),
    issuedAt: timestamp("issued_at", { withTimezone: true }).default(sql`now()`).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedReason: text("revoked_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    userIdx: index("fuel_cards_user_idx").on(t.userId),
    stateIdx: index("fuel_cards_state_idx").on(t.state),
  }),
);

export const cardOrders = pgTable(
  "card_orders",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cardId: text("card_id").references(() => fuelCards.id, { onDelete: "set null" }),
    kind: cardOrderKindEnum("kind").notNull(),
    feeTaka: integer("fee_taka").notNull(),
    fulfillmentOfficeId: text("fulfillment_office_id").references(() => offices.id, {
      onDelete: "set null",
    }),
    courierPartner: text("courier_partner"),
    trackingId: text("tracking_id"),
    status: cardOrderStatusEnum("status").default("pending_payment").notNull(),
    metadata: jsonb("metadata"),
    orderedAt: timestamp("ordered_at", { withTimezone: true }).default(sql`now()`).notNull(),
    fulfilledAt: timestamp("fulfilled_at", { withTimezone: true }),
  },
  (t) => ({
    userIdx: index("card_orders_user_idx").on(t.userId),
    statusIdx: index("card_orders_status_idx").on(t.status),
  }),
);

export const revocationList = pgTable("revocation_list", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  fuelCardId: text("fuel_card_id")
    .notNull()
    .references(() => fuelCards.id, { onDelete: "cascade" }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }).default(sql`now()`).notNull(),
  reason: text("reason"),
});

/** Customer-initiated requests: either restore a revoked card, or replace it with a new one.
 *  Admin approval drives the actual state change (restore or regenerate). */
export const cardRequests = pgTable(
  "card_requests",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    oldCardId: text("old_card_id").references(() => fuelCards.id, { onDelete: "set null" }),
    kind: cardRequestKindEnum("kind").notNull(),
    reason: text("reason"),
    status: cardRequestStatusEnum("status").default("pending").notNull(),
    decisionNote: text("decision_note"),
    decidedBy: text("decided_by").references(() => users.id, { onDelete: "set null" }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    /** When approved: restore returns the old card to `active`; replacement issues a new card. */
    newCardId: text("new_card_id").references(() => fuelCards.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    userIdx: index("card_requests_user_idx").on(t.userId),
    statusIdx: index("card_requests_status_idx").on(t.status),
  }),
);

import { sql } from "drizzle-orm";
import {
  pgTable, text, timestamp, integer, doublePrecision, jsonb, index,
} from "drizzle-orm/pg-core";
import { users } from "./identity";
import { pumps } from "./supply";
import {
  reconStatusEnum, anomalyStatusEnum, anomalySubjectTypeEnum,
  complaintStatusEnum, sanctionKindEnum,
} from "./enums";

export const reconciliationRecords = pgTable(
  "reconciliation_records",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    pumpId: text("pump_id")
      .notNull()
      .references(() => pumps.id, { onDelete: "cascade" }),
    date: timestamp("date", { withTimezone: true }).notNull(),
    dipstickOpenL: integer("dipstick_open_l").notNull(),
    dipstickCloseL: integer("dipstick_close_l").notNull(),
    totalizerOpen: integer("totalizer_open").notNull(),
    totalizerClose: integer("totalizer_close").notNull(),
    recordedSalesL: integer("recorded_sales_l").notNull(),
    varianceL: integer("variance_l").notNull(),
    variancePct: doublePrecision("variance_pct").notNull(),
    photoUrls: jsonb("photo_urls"),
    inspectorId: text("inspector_id").references(() => users.id, { onDelete: "set null" }),
    status: reconStatusEnum("status").default("ok").notNull(),
    submittedBy: text("submitted_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    pumpDateIdx: index("recon_pump_date_idx").on(t.pumpId, t.date),
  }),
);

export const inspectorAudits = pgTable("inspector_audits", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  inspectorId: text("inspector_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  pumpId: text("pump_id")
    .notNull()
    .references(() => pumps.id, { onDelete: "cascade" }),
  scheduledDate: timestamp("scheduled_date", { withTimezone: true }).notNull(),
  completedDate: timestamp("completed_date", { withTimezone: true }),
  dipstickL: integer("dipstick_l"),
  totalizerReading: integer("totalizer_reading"),
  photoUrls: jsonb("photo_urls"),
  varianceL: integer("variance_l"),
  finding: text("finding"),
});

export const anomalyAlerts = pgTable(
  "anomaly_alerts",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    subjectId: text("subject_id").notNull(),
    subjectType: anomalySubjectTypeEnum("subject_type").notNull(),
    subjectLabel: text("subject_label").notNull(),
    score: doublePrecision("score").notNull(),
    ruleIds: jsonb("rule_ids").notNull(),
    status: anomalyStatusEnum("status").default("open").notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }).default(sql`now()`).notNull(),
    reviewedBy: text("reviewed_by").references(() => users.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    actionTaken: text("action_taken"),
    appealStatus: text("appeal_status"),
  },
  (t) => ({
    statusIdx: index("anomaly_status_idx").on(t.status),
    scoreIdx: index("anomaly_score_idx").on(t.score),
  }),
);

export const sanctions = pgTable("sanctions", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
  subjectUserId: text("subject_user_id").references(() => users.id, { onDelete: "cascade" }),
  subjectPumpId: text("subject_pump_id").references(() => pumps.id, { onDelete: "cascade" }),
  kind: sanctionKindEnum("kind").notNull(),
  reason: text("reason").notNull(),
  imposedBy: text("imposed_by").references(() => users.id, { onDelete: "set null" }),
  imposedAt: timestamp("imposed_at", { withTimezone: true }).default(sql`now()`).notNull(),
  liftedAt: timestamp("lifted_at", { withTimezone: true }),
});

export const complaints = pgTable(
  "complaints",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    complainantUserId: text("complainant_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetPumpId: text("target_pump_id").references(() => pumps.id, { onDelete: "set null" }),
    targetEmployeeId: text("target_employee_id").references(() => users.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    body: text("body").notNull(),
    evidenceUrls: jsonb("evidence_urls"),
    status: complaintStatusEnum("status").default("open").notNull(),
    resolvedBy: text("resolved_by").references(() => users.id, { onDelete: "set null" }),
    resolutionNote: text("resolution_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    complainantIdx: index("complaints_complainant_idx").on(t.complainantUserId),
  }),
);

/** Append-only signed audit ledger. */
export const auditEvents = pgTable(
  "audit_events",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    actorUserId: text("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorRole: text("actor_role"),
    action: text("action").notNull(),
    resource: text("resource").notNull(),
    targetId: text("target_id"),
    beforeJson: jsonb("before_json"),
    afterJson: jsonb("after_json"),
    beforeHash: text("before_hash"),
    afterHash: text("after_hash"),
    ip: text("ip"),
    userAgent: text("user_agent"),
    prevHash: text("prev_hash"),
    signature: text("signature"),
    createdAt: timestamp("created_at", { withTimezone: true }).default(sql`now()`).notNull(),
  },
  (t) => ({
    actionIdx: index("audit_action_idx").on(t.action, t.createdAt),
    actorIdx: index("audit_actor_idx").on(t.actorUserId, t.createdAt),
  }),
);

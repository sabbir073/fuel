/* eslint-disable no-console */
import { db } from "../client";
import {
  reconciliationRecords, anomalyAlerts, complaints, sanctions, inspectorAudits,
} from "../schema";
import { deterministicId, daysAgo } from "./helpers";

export async function seedReconAnomalies() {
  console.log("[08] Seeding recon, anomalies, complaints, sanctions, audits…");

  // 5 recon records — one per pump
  const reconData = [
    { pump: "CUM-042", variancePct: 0.15, status: "ok" },
    { pump: "MYM-017", variancePct: 0.85, status: "flagged" },
    { pump: "KHL-031", variancePct: 0.05, status: "ok" },
    { pump: "SYL-009", variancePct: 1.85, status: "suspended" },
    { pump: "RNG-022", variancePct: 0.40, status: "flagged" },
  ] as const;
  const reconRows = reconData.map((r) => ({
    id: deterministicId(`recon:${r.pump}`),
    pumpId: deterministicId(`pump:${r.pump}`),
    date: daysAgo(0),
    dipstickOpenL: 9000,
    dipstickCloseL: 8800 - Math.round(r.variancePct * 50),
    totalizerOpen: 12000,
    totalizerClose: 12200,
    recordedSalesL: 200,
    varianceL: Math.round(r.variancePct * 50),
    variancePct: r.variancePct,
    photoUrls: ["seed://photo-pre.jpg", "seed://photo-post.jpg"],
    inspectorId: deterministicId(`user:inspector`),
    status: r.status,
    submittedBy: deterministicId(`user:pump_manager`),
  }));
  await db.insert(reconciliationRecords).values(reconRows).onConflictDoNothing({ target: reconciliationRecords.id });

  // 4 anomaly alerts
  const anomalyData = [
    { id: "an-1", subjectType: "pump"   as const, subjectId: deterministicId(`pump:CUM-042`), label: "Cumilla #042", score: 0.82, rules: ["recon.variance_high", "ai.cluster"] },
    { id: "an-2", subjectType: "pump"   as const, subjectId: deterministicId(`pump:SYL-009`), label: "Sylhet #009",  score: 0.92, rules: ["recon.variance>1%"] },
    { id: "an-3", subjectType: "tanker" as const, subjectId: deterministicId(`tanker:DHA-T-1042`), label: "Tanker DHA-T-1042", score: 0.71, rules: ["route.deviation"] },
    { id: "an-4", subjectType: "user"   as const, subjectId: deterministicId(`customer:karim`), label: "Card 12345678", score: 0.66, rules: ["geo.spread"] },
  ];
  const anomalyRows = anomalyData.map((a) => ({
    id: deterministicId(a.id),
    subjectId: a.subjectId,
    subjectType: a.subjectType,
    subjectLabel: a.label,
    score: a.score,
    ruleIds: a.rules,
    status: "open" as const,
    openedAt: daysAgo(Math.random() * 3),
  }));
  await db.insert(anomalyAlerts).values(anomalyRows).onConflictDoNothing({ target: anomalyAlerts.id });

  // 3 complaints
  const complaintRows = [
    {
      id: deterministicId(`complaint:1`),
      complainantUserId: deterministicId(`customer:karim`),
      targetPumpId: deterministicId(`pump:MYM-017`),
      kind: "Under-dispensing",
      body: "Filled 10L of octane but gauge showed only 9L progress.",
      status: "open" as const,
    },
    {
      id: deterministicId(`complaint:2`),
      complainantUserId: deterministicId(`customer:fatema`),
      targetPumpId: deterministicId(`pump:CUM-042`),
      kind: "NFC scan failed repeatedly",
      body: "Had to dictate 8-digit ID three times.",
      status: "in_progress" as const,
    },
    {
      id: deterministicId(`complaint:3`),
      complainantUserId: deterministicId(`customer:abdul`),
      kind: "Wallet top-up not credited",
      body: "Topped up via Nagad ৳200 — balance unchanged after 30 min.",
      status: "resolved" as const,
      resolutionNote: "Reconciled — Nagad gateway delay; credited.",
    },
  ];
  await db.insert(complaints).values(complaintRows).onConflictDoNothing({ target: complaints.id });

  // 2 sanctions (1 pump suspended, 1 user disabled)
  const sanctionRows = [
    {
      id: deterministicId(`sanction:1`),
      subjectPumpId: deterministicId(`pump:SYL-009`),
      kind: "pump_suspend" as const,
      reason: "Recon variance > 1.0% for 3 days running",
      imposedBy: deterministicId(`user:dc`),
    },
    {
      id: deterministicId(`sanction:2`),
      subjectUserId: deterministicId(`customer:hasan`),
      kind: "warn" as const,
      reason: "Refuelling at >5 districts in 30 days",
      imposedBy: deterministicId(`user:bpc_audit_officer`),
    },
  ];
  await db.insert(sanctions).values(sanctionRows).onConflictDoNothing({ target: sanctions.id });

  // 6 inspector audits
  const auditRows = ["CUM-042", "MYM-017", "KHL-031", "SYL-009", "RNG-022", "CUM-042"].map((p, i) => ({
    id: deterministicId(`inspect:${i}`),
    inspectorId: deterministicId(`user:inspector`),
    pumpId: deterministicId(`pump:${p}`),
    scheduledDate: daysAgo(i + 1),
    completedDate: daysAgo(i + 1),
    dipstickL: 8000 + Math.round(Math.random() * 1000),
    totalizerReading: 12000 + Math.round(Math.random() * 1000),
    photoUrls: ["seed://insp.jpg"],
    varianceL: i,
    finding: i % 2 === 0 ? "OK" : "Variance flagged",
  }));
  await db.insert(inspectorAudits).values(auditRows).onConflictDoNothing({ target: inspectorAudits.id });

  console.log(`  ✓ ${reconRows.length} recon, ${anomalyRows.length} anomalies, ${complaintRows.length} complaints, ${sanctionRows.length} sanctions, ${auditRows.length} inspector audits`);
}

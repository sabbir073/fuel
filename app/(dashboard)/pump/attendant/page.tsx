import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db/client";
import { eq, and } from "drizzle-orm";
import { pumps, userRoles, roles, systemConfig } from "@/db/schema";
import { getPumpTodayKpis } from "@/lib/db/queries/dashboards";
import { AttendantUI } from "./attendant-ui";

export default async function AttendantTabletPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  // Resolve the attendant's bound pump strictly from user_roles.scope_pump_id
  // (no "first active pump" fallback — that was a security hole).
  const att = await db
    .select({ pumpId: userRoles.scopePumpId })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(
      eq(userRoles.userId, session.user.id),
      eq(roles.code, "pump_attendant"),
    ))
    .limit(1);

  let pumpId = att[0]?.pumpId ?? null;

  // Owners and managers can also use the attendant tablet at one of their own pumps.
  if (!pumpId) {
    const ownerRow = (await db.select().from(pumps).where(eq(pumps.ownerUserId, session.user.id)).limit(1))[0];
    if (ownerRow) pumpId = ownerRow.id;
  }
  if (!pumpId) {
    const mgrRow = (await db
      .select({ pumpId: userRoles.scopePumpId })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(and(
        eq(userRoles.userId, session.user.id),
        eq(roles.code, "pump_manager"),
      ))
      .limit(1))[0];
    if (mgrRow) pumpId = mgrRow.pumpId;
  }

  if (!pumpId) {
    return (
      <div className="p-6 text-sm text-slate-500">
        You are not assigned to any pump yet. Ask the pump owner to invite you, or contact admin.
      </div>
    );
  }

  const pump = (await db.select().from(pumps).where(eq(pumps.id, pumpId)).limit(1))[0];
  if (!pump) {
    return <div className="p-6 text-sm text-slate-500">Assigned pump no longer exists.</div>;
  }
  if (pump.status !== "active") {
    return (
      <div className="p-6 text-sm text-amber-700 dark:text-amber-300">
        Pump <span className="font-mono">{pump.bpcCode}</span> is currently
        {" "}<span className="font-semibold">{pump.status}</span>. Sales are suspended until it's reactivated.
      </div>
    );
  }

  const [kpis, cfgRow] = await Promise.all([
    getPumpTodayKpis(pump.id),
    db.select().from(systemConfig).where(eq(systemConfig.id, "singleton")).limit(1),
  ]);

  return (
    <AttendantUI
      pumpId={pump.id}
      pumpName={pump.name}
      pumpBpcCode={pump.bpcCode}
      perRefuelFee={Number(cfgRow[0]?.perRefuelFeeBdt ?? 0.10)}
      initialKpis={{ count: Number(kpis.cnt), litres: Number(kpis.litres), fee: Number(kpis.fee) }}
    />
  );
}

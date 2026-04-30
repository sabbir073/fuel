/* eslint-disable no-console */
import { db } from "../client";
import { users, vehicles, purposes, userRoles } from "../schema";
import { hashPassword, deterministicId, nidHash, DEMO_PASSWORD, daysAgo } from "./helpers";

export const SAMPLE_CUSTOMERS = [
  { handle: "karim",   name: "Md. Karim Uddin",   nid: "1234567890", phone: "+88017111000001", vehicles: ["motorcycle", "private_car"], purpose: "irrigation" as const },
  { handle: "fatema",  name: "Fatema Begum",      nid: "2234567890", phone: "+88017111000002", vehicles: ["motorcycle"] },
  { handle: "abdul",   name: "Abdul Rahman",      nid: "3234567890", phone: "+88017111000003", vehicles: ["private_car"], purpose: "household_cooking" as const },
  { handle: "nusrat",  name: "Nusrat Jahan",      nid: "4234567890", phone: "+88017111000004", vehicles: ["motorcycle", "cng_rickshaw"] },
  { handle: "ismail",  name: "Md. Ismail Hossain", nid: "5234567890", phone: "+88017111000005", vehicles: ["truck", "lcv"] },
  { handle: "rashida", name: "Rashida Khatun",    nid: "6234567890", phone: "+88017111000006", vehicles: ["motorcycle"] },
  { handle: "hasan",   name: "Hasan Mahmud",      nid: "7234567890", phone: "+88017111000007", vehicles: ["private_car", "tractor"] },
  { handle: "sharmin", name: "Sharmin Akter",     nid: "8234567890", phone: "+88017111000008", vehicles: ["bus"] },
];

const ALLOWANCE: Record<string, number> = {
  motorcycle: 30, private_car: 60, cng_rickshaw: 60, lcv: 90, bus: 800, truck: 600, tractor: 80,
};

export async function seedCustomers() {
  console.log("[05] Seeding 8 sample vehicle owners + their vehicles + purposes…");

  const passwordHash = hashPassword(DEMO_PASSWORD);

  const userRows = SAMPLE_CUSTOMERS.map((c) => ({
    id: deterministicId(`customer:${c.handle}`),
    name: c.name,
    email: `${c.handle}@nsfs.demo`,
    phone: c.phone,
    nidHash: nidHash(c.nid),
    idBasis: "nid" as const,
    passwordHash,
    status: "active" as const,
    emailVerified: new Date(),
  }));
  await db.insert(users).values(userRows).onConflictDoNothing({ target: users.email });

  // Assign vehicle_owner role to each
  const urRows = SAMPLE_CUSTOMERS.map((c) => ({
    id: deterministicId(`user_role:customer:${c.handle}:vehicle_owner`),
    userId: deterministicId(`customer:${c.handle}`),
    roleId: deterministicId(`role:vehicle_owner`),
  }));
  await db.insert(userRoles).values(urRows).onConflictDoNothing({ target: userRoles.id });

  // Vehicles
  const vRows: typeof vehicles.$inferInsert[] = [];
  for (const c of SAMPLE_CUSTOMERS) {
    c.vehicles.forEach((vt, i) => {
      const reg = `${c.handle.toUpperCase()}-${vt.toUpperCase()}-${1000 + i}`;
      vRows.push({
        id: deterministicId(`veh:${reg}`),
        brtaRegNo: reg,
        plate: `DHA-${String(i + 1).padStart(2, "0")}-${(Math.floor(Math.random() * 9000) + 1000)}`,
        ownerUserId: deterministicId(`customer:${c.handle}`),
        type: vt as any,
        engineCc: vt === "motorcycle" ? 125 : vt === "tractor" ? 2500 : vt === "truck" || vt === "bus" ? 5000 : 1500,
        status: "active",
        allowanceL: ALLOWANCE[vt] ?? 30,
      });
    });
  }
  await db.insert(vehicles).values(vRows).onConflictDoNothing({ target: vehicles.brtaRegNo });

  // Purposes (irrigation + cooking)
  const pRows: typeof purposes.$inferInsert[] = [];
  for (const c of SAMPLE_CUSTOMERS) {
    if (!c.purpose) continue;
    const allowance =
      c.purpose === "irrigation" ? 60 : // 24 L * 2.5 acres
      c.purpose === "household_cooking" ? 5 :
      40;
    pRows.push({
      id: deterministicId(`purpose:${c.handle}:${c.purpose}`),
      userId: deterministicId(`customer:${c.handle}`),
      kind: c.purpose,
      refDocUrl: `khatian://${c.nid.slice(-4)}`,
      approvedByOfficerId: deterministicId(`user:uao`),
      approvedAt: daysAgo(30),
      allowanceL: allowance,
      validFrom: daysAgo(30),
      validTo: daysAgo(-90),
      status: "approved",
    });
  }

  // Plus 4 pending purpose applications from non-customer roles
  const pendingApps = [
    { handle: "fatema",  kind: "fishing"   as const, allowance: 50 },
    { handle: "ismail",  kind: "generator" as const, allowance: 100 },
    { handle: "rashida", kind: "irrigation" as const, allowance: 24 },
    { handle: "sharmin", kind: "irrigation" as const, allowance: 48 },
  ];
  for (const app of pendingApps) {
    pRows.push({
      id: deterministicId(`purpose:pending:${app.handle}:${app.kind}`),
      userId: deterministicId(`customer:${app.handle}`),
      kind: app.kind,
      refDocUrl: `seed://${app.kind}/${app.handle}`,
      allowanceL: app.allowance,
      status: "pending",
    });
  }

  await db.insert(purposes).values(pRows).onConflictDoNothing({ target: purposes.id });

  console.log(`  ✓ ${userRows.length} customers, ${vRows.length} vehicles, ${pRows.length} purposes`);
}

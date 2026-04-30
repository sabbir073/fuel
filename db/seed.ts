/* eslint-disable no-console */
import "./bootstrap-env";

import { seedRolesAndPermissions } from "./seed/00_roles_permissions";
import { seedSystemConfig } from "./seed/01_system_config";
import { seedUsersPerRole } from "./seed/02_users_per_role";
import { seedOfficesAndTerminals } from "./seed/03_offices_terminals";
import { seedSupplyChain } from "./seed/04_supply_chain";
import { seedCustomers } from "./seed/05_customers";
import { seedCardsAndWallets } from "./seed/06_cards_wallets";
import { seedSales } from "./seed/07_sales";
import { seedReconAnomalies } from "./seed/08_recon_anomalies";
import { seedNotices } from "./seed/10_notices";

async function main() {
  console.log("🌱 NSFS database seed starting…\n");
  await seedRolesAndPermissions();
  await seedSystemConfig();
  await seedUsersPerRole();
  await seedOfficesAndTerminals();
  await seedSupplyChain();
  await seedCustomers();
  await seedCardsAndWallets();
  await seedSales();
  await seedReconAnomalies();
  await seedNotices();
  console.log("\n✅ Seed complete. Demo password for every account: nsfs-2026");
  process.exit(0);
}

main().catch((err) => {
  console.error("\n❌ Seed failed:", err);
  process.exit(1);
});

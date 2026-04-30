import { redirect } from "next/navigation";
import { auth } from "@/auth";

/** /gov entry — routes the officer to their default geographic dashboard. */
export default async function GovIndex() {
  const session = await auth();
  const role = session?.user?.activeRole;

  // Officer routing rules
  if (role === "uao" || role === "ufo") redirect("/gov/approvals");
  if (role === "inspector") redirect("/gov/inspector");
  if (role === "dc" || role === "uno") redirect("/gov/district");
  if (role === "bpc_region_director") redirect("/gov/regional");
  if (role === "bpc_pricing_officer") redirect("/gov/financial");
  if (role === "bpc_audit_officer") redirect("/gov/anomalies");

  // Default for everyone else (BPC HQ, Energy Secretary, etc.)
  redirect("/gov/national");
}

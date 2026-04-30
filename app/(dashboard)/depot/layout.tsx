import { requireTier } from "@/lib/auth/guard";

export default async function DepotTierGuard({ children }: { children: React.ReactNode }) {
  await requireTier("depot");
  return <>{children}</>;
}

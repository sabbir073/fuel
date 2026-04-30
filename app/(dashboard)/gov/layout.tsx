import { requireTier } from "@/lib/auth/guard";

export default async function GovTierGuard({ children }: { children: React.ReactNode }) {
  await requireTier("gov");
  return <>{children}</>;
}

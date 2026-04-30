import { requireTier } from "@/lib/auth/guard";

export default async function PumpTierGuard({ children }: { children: React.ReactNode }) {
  await requireTier("pump");
  return <>{children}</>;
}

import { requireTier } from "@/lib/auth/guard";

export default async function CustomerTierGuard({ children }: { children: React.ReactNode }) {
  await requireTier("customer");
  return <>{children}</>;
}

import { requireTier } from "@/lib/auth/guard";

export default async function AdminTierGuard({ children }: { children: React.ReactNode }) {
  await requireTier("admin");
  return <>{children}</>;
}

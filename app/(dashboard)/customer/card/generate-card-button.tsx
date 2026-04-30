"use client";

import { useTransition } from "react";
import { CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateDigitalCard } from "@/lib/db/mutations";
import { toast } from "sonner";

export function GenerateCardButton() {
  const [pending, start] = useTransition();
  function gen() {
    start(async () => {
      try {
        const r = await generateDigitalCard();
        toast.success(`Fuel Pass generated · Card ID ${r.cardId8.replace(/^(\d{4})(\d{4})$/, "$1-$2")}`);
      } catch (e: any) {
        toast.error(e?.message ?? "Generate failed");
      }
    });
  }
  return (
    <Button size="lg" onClick={gen} disabled={pending}>
      <CreditCard className="h-4 w-4" />
      {pending ? "Generating…" : "Generate my Fuel Pass"}
    </Button>
  );
}

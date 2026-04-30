"use client";

import * as React from "react";
import { useTransition } from "react";
import { Eye, Ban, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { actionAnomaly } from "@/lib/db/mutations";
import { toast } from "sonner";

export function AnomalyActions({ anomalyId }: { anomalyId: string }) {
  const [pending, start] = useTransition();
  function action(decision: "dismiss" | "warn" | "suspend") {
    start(async () => {
      try {
        await actionAnomaly(anomalyId, decision, decision === "warn" ? "Issued warning" : decision === "suspend" ? "Sanctioned after review" : undefined);
        toast.success(`Action: ${decision}`);
      } catch (e: any) {
        toast.error(e?.message ?? "Action failed");
      }
    });
  }

  return (
    <div className="flex gap-2">
      <Button size="sm" variant="outline" onClick={() => action("dismiss")} disabled={pending}><Eye className="h-3.5 w-3.5" /> Dismiss</Button>
      <Button size="sm" variant="ghost" onClick={() => action("warn")} disabled={pending}><MessageSquare className="h-3.5 w-3.5" /> Warn</Button>
      <Button size="sm" variant="danger" onClick={() => action("suspend")} disabled={pending}><Ban className="h-3.5 w-3.5" /> Sanction</Button>
    </div>
  );
}

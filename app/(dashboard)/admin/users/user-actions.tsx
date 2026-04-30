"use client";

import * as React from "react";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { disableUser, enableUser } from "@/lib/db/mutations";
import { toast } from "sonner";

export function UserActions({ userId, status }: { userId: string; status: string }) {
  const [pending, start] = useTransition();
  function toggle() {
    start(async () => {
      try {
        if (status === "active") {
          await disableUser(userId);
          toast.success("User disabled");
        } else {
          await enableUser(userId);
          toast.success("User enabled");
        }
      } catch (e: any) {
        toast.error(e?.message ?? "Action failed");
      }
    });
  }
  return (
    <Button size="sm" variant={status === "active" ? "outline" : "primary"} onClick={toggle} disabled={pending}>
      {status === "active" ? "Disable" : "Enable"}
    </Button>
  );
}

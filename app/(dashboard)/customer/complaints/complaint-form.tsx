"use client";

import * as React from "react";
import { useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { fileComplaint } from "@/lib/db/mutations";
import { toast } from "sonner";

export function ComplaintForm() {
  const [pending, start] = useTransition();
  const [kind, setKind] = React.useState("Under-dispensing");
  const [body, setBody] = React.useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (body.trim().length < 10) {
      toast.error("Please describe the issue (at least 10 characters)");
      return;
    }
    start(async () => {
      try {
        await fileComplaint({ kind, body });
        toast.success("Complaint submitted — case ID will arrive via SMS");
        setBody("");
      } catch (e: any) {
        toast.error(e?.message ?? "Submit failed");
      }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>File a new complaint</CardTitle></CardHeader>
      <CardContent>
        <form className="grid grid-cols-1 gap-4 md:grid-cols-2" onSubmit={submit}>
          <div>
            <Label>Kind</Label>
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option>Under-dispensing</option>
              <option>Pump tablet down</option>
              <option>Wrong fuel</option>
              <option>Pump misconduct</option>
              <option>Wallet issue</option>
              <option>Other</option>
            </Select>
          </div>
          <div className="md:col-span-2">
            <Label>Describe what happened</Label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Time, what you ordered vs what was delivered, anything else…" />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <Button type="submit" disabled={pending}>{pending ? "Submitting…" : "Submit complaint"}</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

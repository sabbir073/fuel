"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function VerifyPage() {
  const router = useRouter();
  const [otp, setOtp] = React.useState(["", "", "", "", "", ""]);
  const [seconds, setSeconds] = React.useState(45);
  const inputs = React.useRef<(HTMLInputElement | null)[]>([]);

  React.useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  function setDigit(i: number, v: string) {
    const d = v.replace(/\D/g, "").slice(0, 1);
    setOtp((arr) => {
      const copy = [...arr];
      copy[i] = d;
      return copy;
    });
    if (d && i < 5) inputs.current[i + 1]?.focus();
  }

  function onPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (text.length === 6) {
      setOtp(text.split(""));
      inputs.current[5]?.focus();
      e.preventDefault();
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const code = otp.join("");
    if (code.length < 6) {
      toast.error("Enter the 6-digit code");
      return;
    }
    toast.success("Verified — your digital Fuel Pass is ready");
    router.push("/customer");
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Verify your phone</h1>
      <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
        We sent a 6-digit code to your registered SIM. Enter it to continue.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <div className="flex justify-between gap-2">
          {otp.map((d, i) => (
            <Input
              key={i}
              ref={(el) => { inputs.current[i] = el; }}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onPaste={onPaste}
              inputMode="numeric"
              maxLength={1}
              className="h-14 w-12 text-center text-lg font-semibold tracking-wide"
            />
          ))}
        </div>

        <Button type="submit" size="lg" className="w-full">
          Verify and continue
        </Button>

        <div className="text-center text-xs text-slate-500 dark:text-slate-400">
          Didn't receive the code?{" "}
          {seconds > 0 ? (
            <span>Resend in {seconds}s</span>
          ) : (
            <button
              type="button"
              className="text-brand-600 hover:underline"
              onClick={() => {
                setSeconds(45);
                toast.message("New code sent");
              }}
            >
              Resend now
            </button>
          )}
        </div>
      </form>

      <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Wrong number?{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Go back
        </Link>
      </p>
    </div>
  );
}

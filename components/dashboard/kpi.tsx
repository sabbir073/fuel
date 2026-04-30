import * as React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  deltaPct,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  deltaPct?: number;
  hint?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "default" | "green" | "amber" | "red" | "brand";
}) {
  const toneRing: Record<string, string> = {
    default: "",
    green: "ring-1 ring-emerald-200 dark:ring-emerald-900/60",
    amber: "ring-1 ring-amber-200 dark:ring-amber-900/60",
    red: "ring-1 ring-red-200 dark:ring-red-900/60",
    brand: "ring-1 ring-brand-200 dark:ring-brand-900/60",
  };
  const iconBg: Record<string, string> = {
    default: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
    green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
    amber: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
    red: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
    brand: "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300",
  };
  const positive = (deltaPct ?? 0) >= 0;
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgb(15_23_42_/_0.04),0_4px_12px_rgb(15_23_42_/_0.06)]",
        "dark:border-slate-800 dark:bg-slate-900",
        toneRing[tone],
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {label}
          </div>
          <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {value}
          </div>
          {hint && <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
          {typeof deltaPct === "number" && (
            <div
              className={cn(
                "mt-2 inline-flex items-center gap-1 text-xs font-medium",
                positive ? "text-emerald-600" : "text-red-600",
              )}
            >
              {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(deltaPct).toFixed(1)}% vs last period
            </div>
          )}
        </div>
        {Icon && (
          <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", iconBg[tone])}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}

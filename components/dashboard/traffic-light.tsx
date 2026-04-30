import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Status = "green" | "amber" | "red";

const STYLES: Record<Status, { ring: string; bg: string; text: string; Icon: React.ComponentType<{ className?: string }>; label: string }> = {
  green: {
    ring: "ring-emerald-300 dark:ring-emerald-700",
    bg: "bg-emerald-50 dark:bg-emerald-950/40",
    text: "text-emerald-700 dark:text-emerald-300",
    Icon: CheckCircle2,
    label: "OK to dispense",
  },
  amber: {
    ring: "ring-amber-300 dark:ring-amber-700",
    bg: "bg-amber-50 dark:bg-amber-950/40",
    text: "text-amber-800 dark:text-amber-300",
    Icon: AlertTriangle,
    label: "Quota will be exceeded",
  },
  red: {
    ring: "ring-red-300 dark:ring-red-700",
    bg: "bg-red-50 dark:bg-red-950/40",
    text: "text-red-700 dark:text-red-300",
    Icon: XCircle,
    label: "DO NOT DISPENSE",
  },
};

export function TrafficLight({
  status,
  reason,
  className,
}: {
  status: Status;
  reason?: string;
  className?: string;
}) {
  const s = STYLES[status];
  const Icon = s.Icon;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center gap-3 rounded-xl ring-2 px-4 py-3",
        s.ring,
        s.bg,
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "h-3 w-3 rounded-full",
            status === "green" && "bg-emerald-500",
            status === "amber" && "bg-amber-500",
            status === "red" && "bg-red-500",
          )}
        />
        <Icon className={cn("h-5 w-5", s.text)} />
      </div>
      <div className="leading-tight">
        <div className={cn("text-sm font-semibold", s.text)}>{s.label}</div>
        {reason && <div className="text-xs text-slate-600 dark:text-slate-400">{reason}</div>}
      </div>
    </div>
  );
}

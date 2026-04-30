import * as React from "react";
import { cn } from "@/lib/utils";

/** A horizontal separator. */
export const Separator = ({ className, vertical = false }: { className?: string; vertical?: boolean }) => (
  <div
    role="separator"
    className={cn(
      vertical ? "w-px h-full" : "h-px w-full",
      "bg-slate-200 dark:bg-slate-800",
      className,
    )}
  />
);

/** Skeleton placeholder. */
export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn("animate-pulse rounded-md bg-slate-200 dark:bg-slate-800", className)} />
);

/** Progress bar. */
export const Progress = ({ value = 0, max = 100, className, barClassName }: {
  value?: number; max?: number; className?: string; barClassName?: string;
}) => {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800", className)}>
      <div
        className={cn("h-full bg-brand-500 transition-all", barClassName)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

/** A simple pill-style switch (controlled). */
export const Switch = ({
  checked, onCheckedChange, disabled, label,
}: {
  checked: boolean; onCheckedChange: (v: boolean) => void; disabled?: boolean; label?: string;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onCheckedChange(!checked)}
    className={cn(
      "relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2",
      checked ? "bg-brand-500" : "bg-slate-300 dark:bg-slate-700",
      disabled && "opacity-50 cursor-not-allowed",
    )}
  >
    <span
      className={cn(
        "inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform",
        checked ? "translate-x-5" : "translate-x-1",
      )}
    />
  </button>
);

/** Avatar (initials only — no external image dependencies). */
export const Avatar = ({ name, size = 36 }: { name: string; size?: number; src?: string }) => {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div
      className="inline-flex items-center justify-center rounded-full bg-brand-100 text-brand-700 font-semibold dark:bg-brand-900/40 dark:text-brand-200"
      style={{ width: size, height: size, fontSize: size / 2.6 }}
    >
      {initials}
    </div>
  );
};

/** Section page header. */
export const PageHeader = ({
  title, subtitle, actions, breadcrumbs,
}: {
  title: string; subtitle?: string; actions?: React.ReactNode; breadcrumbs?: { label: string; href?: string }[];
}) => (
  <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between mb-6">
    <div>
      {breadcrumbs && (
        <nav className="text-xs text-slate-500 dark:text-slate-400 mb-1">
          {breadcrumbs.map((b, i) => (
            <span key={i}>
              {b.href ? <a href={b.href} className="hover:text-brand-600">{b.label}</a> : b.label}
              {i < breadcrumbs.length - 1 && <span className="mx-1.5">/</span>}
            </span>
          ))}
        </nav>
      )}
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2">{actions}</div>}
  </div>
);

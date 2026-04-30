"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Input, Label, Textarea } from "./input";

/* ─────────────────────────────────────────────────────────────
 *  Tailwind-only modal/dialog primitives — replaces window.alert,
 *  window.confirm, window.prompt across the app.
 *
 *  Usage:
 *
 *    const { askText, askConfirm, askChoice, dialog } = useDialogs();
 *    return (
 *      <>
 *        {dialog}
 *        <Button onClick={async () => {
 *          const reason = await askText({ title: "Why suspend?", label: "Reason" });
 *          if (!reason) return;
 *          const ok = await askConfirm({ title: "Suspend pump?", body: "This is reversible." });
 *          if (!ok) return;
 *          ...
 *        }} />
 *      </>
 *    );
 * ───────────────────────────────────────────────────────────── */

export function Dialog({
  open, onClose, title, description, children, footer, size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-lg" };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      {/* Panel */}
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl",
          "dark:border-slate-800 dark:bg-slate-900",
          widths[size],
        )}
      >
        {(title || description) && (
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div>
              {title && <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h2>}
              {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
            </div>
            <button
              onClick={onClose}
              className="-m-1 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {children && <div className="max-h-[70vh] overflow-y-auto scrollbar-thin px-5 py-4">{children}</div>}
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/40">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Hook with three async helpers ──────────────────────────── */

type TextRequest = {
  type: "text";
  title: string;
  description?: string;
  label?: string;
  placeholder?: string;
  multiline?: boolean;
  defaultValue?: string;
  confirmText?: string;
  cancelText?: string;
  required?: boolean;
  minLength?: number;
  inputType?: "text" | "number";
  resolve: (value: string | null) => void;
};
type ConfirmRequest = {
  type: "confirm";
  title: string;
  body?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  resolve: (value: boolean) => void;
};
type ChoiceRequest = {
  type: "choice";
  title: string;
  body?: string;
  options: { id: string; label: string; tone?: "primary" | "danger" | "outline" }[];
  cancelText?: string;
  resolve: (id: string | null) => void;
};
type Request = TextRequest | ConfirmRequest | ChoiceRequest;

export function useDialogs() {
  const [req, setReq] = React.useState<Request | null>(null);
  const [textValue, setTextValue] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const close = (returnVal: any) => {
    if (!req) return;
    if (req.type === "text") (req.resolve as (v: string | null) => void)(returnVal);
    else if (req.type === "confirm") (req.resolve as (v: boolean) => void)(returnVal);
    else if (req.type === "choice") (req.resolve as (v: string | null) => void)(returnVal);
    setReq(null);
    setTextValue("");
    setError(null);
  };

  const askText = React.useCallback(
    (opts: Omit<TextRequest, "type" | "resolve">) =>
      new Promise<string | null>((resolve) => {
        setTextValue(opts.defaultValue ?? "");
        setError(null);
        setReq({ type: "text", ...opts, resolve });
      }),
    [],
  );

  const askConfirm = React.useCallback(
    (opts: Omit<ConfirmRequest, "type" | "resolve">) =>
      new Promise<boolean>((resolve) => {
        setReq({ type: "confirm", ...opts, resolve });
      }),
    [],
  );

  const askChoice = React.useCallback(
    (opts: Omit<ChoiceRequest, "type" | "resolve">) =>
      new Promise<string | null>((resolve) => {
        setReq({ type: "choice", ...opts, resolve });
      }),
    [],
  );

  let dialog: React.ReactNode = null;

  if (req?.type === "text") {
    const minLen = req.minLength ?? (req.required ? 1 : 0);
    const submit = () => {
      const v = textValue.trim();
      if (req.required && v.length === 0) {
        setError("This field is required.");
        return;
      }
      if (minLen > 0 && v.length < minLen) {
        setError(`Please enter at least ${minLen} characters.`);
        return;
      }
      close(v);
    };
    dialog = (
      <Dialog
        open
        onClose={() => close(null)}
        title={req.title}
        description={req.description}
        footer={
          <>
            <Button variant="outline" onClick={() => close(null)}>{req.cancelText ?? "Cancel"}</Button>
            <Button onClick={submit}>{req.confirmText ?? "Submit"}</Button>
          </>
        }
      >
        {req.label && <Label>{req.label}</Label>}
        {req.multiline ? (
          <Textarea
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            placeholder={req.placeholder}
            autoFocus
          />
        ) : (
          <Input
            type={req.inputType ?? "text"}
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            placeholder={req.placeholder}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
            autoFocus
          />
        )}
        {error && <div className="mt-2 text-xs text-red-600">{error}</div>}
      </Dialog>
    );
  } else if (req?.type === "confirm") {
    dialog = (
      <Dialog
        open
        onClose={() => close(false)}
        title={req.title}
        description={req.body}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => close(false)}>{req.cancelText ?? "Cancel"}</Button>
            <Button variant={req.destructive ? "danger" : "primary"} onClick={() => close(true)}>
              {req.confirmText ?? "Confirm"}
            </Button>
          </>
        }
      />
    );
  } else if (req?.type === "choice") {
    dialog = (
      <Dialog
        open
        onClose={() => close(null)}
        title={req.title}
        description={req.body}
        footer={
          <Button variant="outline" onClick={() => close(null)}>{req.cancelText ?? "Cancel"}</Button>
        }
      >
        <div className="space-y-2">
          {req.options.map((o) => (
            <Button
              key={o.id}
              variant={o.tone ?? "outline"}
              className="w-full justify-start"
              onClick={() => close(o.id)}
            >
              {o.label}
            </Button>
          ))}
        </div>
      </Dialog>
    );
  }

  return { askText, askConfirm, askChoice, dialog };
}

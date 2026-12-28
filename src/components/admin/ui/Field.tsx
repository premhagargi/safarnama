"use client";

import { useId, type InputHTMLAttributes, type Ref, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";

export type FieldControlProps = {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
};

/**
 * Label + control + hint/error, wired for screen readers.
 * The control is rendered by `children`, which receives the ids to spread onto it.
 */
export function Field({
  label,
  hint,
  error,
  optional = false,
  hideLabel = false,
  className,
  children,
}: {
  label: ReactNode;
  /** The section heading already names the field: keep the label for screen readers only. */
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className={cn("flex items-baseline justify-between gap-2 text-[13px] font-medium text-stone-800", hideLabel && "sr-only")}>
        <span>{label}</span>
        {optional && <span className="text-xs font-normal text-stone-500">Optional</span>}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {error && (
        <p id={errorId} className="text-xs font-medium text-red-700">
          {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-xs text-stone-500">
          {hint}
        </p>
      )}
    </div>
  );
}

const CONTROL =
  "w-full rounded-lg border border-stone-200 bg-white text-[13px] text-stone-900 shadow-[inset_0_1px_1px_rgb(28_25_23/0.03)] outline-none transition-[border-color,box-shadow] placeholder:text-stone-400 hover:border-stone-300 focus:border-brand-crimson focus:ring-[3px] focus:ring-brand-crimson/15 disabled:cursor-not-allowed disabled:bg-stone-50 disabled:text-stone-500 aria-[invalid=true]:border-red-400 aria-[invalid=true]:focus:ring-red-500/15";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input className={cn(CONTROL, "h-9 px-3", className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(CONTROL, "min-h-20 px-3 py-2 leading-relaxed", className)} {...props} />;
}

/** A native select. While its options load (`loading`), it is disabled and the spinner sits where the arrow goes. */
export function Select({
  className,
  children,
  loading = false,
  disabled,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { loading?: boolean }) {
  return (
    <div className={cn("relative", className)}>
      <select
        className={cn(CONTROL, "h-9 cursor-pointer appearance-none pl-3 pr-8")}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {children}
      </select>
      {loading ? (
        <Spinner size={14} className="pointer-events-none absolute right-2.5 top-1/2 -mt-[7px] text-brand-crimson" />
      ) : (
        <Icon
          name="chevronDown"
          size={14}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500"
        />
      )}
    </div>
  );
}

export function Checkbox({
  label,
  description,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { label: ReactNode; description?: ReactNode }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-2.5 text-[13px]", className)}>
      <input type="checkbox" className="oxd-checkbox peer sr-only" {...props} />
      <span aria-hidden="true" className="oxd-checkbox-box mt-0.5">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5 9.5 17 19 7.5" pathLength={1} className="oxd-check-path" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="font-medium text-stone-800">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-stone-500">{description}</span>}
      </span>
    </label>
  );
}

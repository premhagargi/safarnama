"use client";

import type { KeyboardEvent } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { useSlidingIndicator } from "@/lib/admin/ui/use-sliding-indicator";

/** countNote says what the count is when it isn't the whole list, like "new". */
export type SegmentOption<V extends string> = { value: V; label: string; count?: number; countNote?: string };

/** Single-choice pill group (quick filters, scopes). Arrow keys move between options. */
export function SegmentedControl<V extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  className,
}: {
  label: string;
  options: SegmentOption<V>[];
  value: V;
  onChange: (value: V) => void;
  /** While a change is saving: the group stays visible but takes no input. */
  disabled?: boolean;
  className?: string;
}) {
  const { containerRef, indicatorRef } = useSlidingIndicator<HTMLDivElement>('[aria-checked="true"]', value);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    if (disabled) return;
    const index = options.findIndex((o) => o.value === value);
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = options[(index + step + options.length) % options.length];
    onChange(next.value);
    const target = event.currentTarget.querySelector<HTMLButtonElement>(`[data-value="${next.value}"]`);
    target?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      ref={containerRef}
      onKeyDown={onKeyDown}
      className={cn("relative inline-flex items-center gap-0.5 rounded-lg bg-stone-100 p-0.5", className)}
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="oxd-indicator pointer-events-none absolute inset-y-0.5 left-0 rounded-md bg-white opacity-0 shadow-[0_1px_2px_rgb(28_25_23/0.08)] ring-1 ring-stone-200"
      />
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            data-value={option.value}
            disabled={disabled}
            onClick={() => {
              if (!selected) onChange(option.value);
            }}
            className={cn(
              "relative z-[1] inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium transition-colors disabled:cursor-wait",
              selected ? "text-stone-900" : "text-stone-600 hover:text-stone-900"
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span
                className={cn(
                  "oxd-num rounded px-1 text-[11px]",
                  selected ? "bg-stone-100 text-stone-700" : "bg-stone-200/70 text-stone-600"
                )}
              >
                {option.count}
                {option.countNote ? ` ${option.countNote}` : null}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

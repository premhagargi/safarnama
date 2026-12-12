"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { useSlidingIndicator } from "@/lib/admin/ui/use-sliding-indicator";

export type TabItem<V extends string> = { value: V; label: string; count?: number };

const tabId = (base: string, value: string) => `${base}-tab-${value}`;
const panelId = (base: string, value: string) => `${base}-panel-${value}`;

/** Underlined tab bar (WAI-ARIA tabs pattern). Pair with <TabPanel> using the same idBase. */
export function Tabs<V extends string>({
  idBase,
  label,
  items,
  value,
  onChange,
}: {
  idBase: string;
  label: string;
  items: TabItem<V>[];
  value: V;
  onChange: (value: V) => void;
}) {
  const { containerRef, indicatorRef } = useSlidingIndicator<HTMLDivElement>('[aria-selected="true"]', value);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = items.findIndex((i) => i.value === value);
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (index + 1) % items.length;
    if (event.key === "ArrowLeft") next = (index - 1 + items.length) % items.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = items.length - 1;
    if (next === null) return;
    event.preventDefault();
    onChange(items[next].value);
    document.getElementById(tabId(idBase, items[next].value))?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={label}
      ref={containerRef}
      onKeyDown={onKeyDown}
      className="no-scrollbar relative flex gap-1 overflow-x-auto border-b border-stone-200"
    >
      <span
        ref={indicatorRef}
        aria-hidden="true"
        className="oxd-indicator pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-brand-crimson opacity-0"
      />
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            id={tabId(idBase, item.value)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId(idBase, item.value)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
            className={cn(
              "-mb-px inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-[13px] font-medium transition-colors",
              selected
                ? "border-transparent text-stone-900"
                : "border-transparent text-stone-500 hover:border-stone-300 hover:text-stone-800"
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span className="oxd-num rounded bg-stone-100 px-1 text-[11px] text-stone-600">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ idBase, value, children }: { idBase: string; value: string; children: ReactNode }) {
  return (
    <div id={panelId(idBase, value)} role="tabpanel" aria-labelledby={tabId(idBase, value)} tabIndex={0} className="pt-4">
      <div key={value} className="oxd-fade-in">
        {children}
      </div>
    </div>
  );
}

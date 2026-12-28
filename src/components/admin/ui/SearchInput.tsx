"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { Icon } from "./Icon";
import { Kbd } from "./Badge";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** List search box. Press "/" anywhere on the page to focus it. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target) || document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      ref.current?.focus();
      ref.current?.select();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className={cn("relative min-w-0", className)}>
      <Icon name="search" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.preventDefault();
            onChange("");
          }
        }}
        placeholder={placeholder}
        aria-label={label}
        aria-keyshortcuts="/"
        className="h-10 w-full rounded-lg sm:h-9 border border-stone-200 bg-white pl-9 pr-9 text-[13px] text-stone-900 shadow-[inset_0_1px_1px_rgb(28_25_23/0.03)] outline-none transition-[border-color,box-shadow] placeholder:text-stone-400 hover:border-stone-300 focus:border-brand-crimson focus:ring-[3px] focus:ring-brand-crimson/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 cursor-pointer place-items-center rounded-md text-stone-500 hover:bg-stone-100 hover:text-stone-700"
        >
          <Icon name="close" size={13} />
        </button>
      ) : (
        <span className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 lg:block">
          <Kbd>/</Kbd>
        </span>
      )}
    </div>
  );
}

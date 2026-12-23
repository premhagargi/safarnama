"use client";

/**
 * Menu button (WAI-ARIA menu pattern): a trigger and a short list of actions.
 * Arrow keys move, Enter or Space picks, Escape closes and returns focus.
 * The list is positioned under the trigger, aligned to its right edge, and
 * takes no space in the layout, so opening it never moves the page.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { Icon, type AdminIconName } from "./Icon";
import { buttonClasses } from "./Button";

export type MenuAction = {
  key: string;
  label: string;
  icon?: AdminIconName;
  tone?: "default" | "danger";
  disabled?: boolean;
  /** Shown under the label when the action is disabled, so it's clear why. */
  hint?: string;
  onSelect: () => void;
};

export function Menu({ label, actions, icon = "more", size = "md" }: { label: string; actions: MenuAction[]; icon?: AdminIconName; size?: "sm" | "md" }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const enabled = actions.map((a, i) => (a.disabled ? -1 : i)).filter((i) => i >= 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!list.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.focus();
  }, [open, active]);

  const openAt = (index: number) => {
    setActive(index);
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };
  const move = (dir: 1 | -1) => {
    const pos = enabled.indexOf(active);
    setActive(enabled[(pos + dir + enabled.length) % enabled.length]);
  };

  const onListKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Home") setActive(enabled[0]);
    else if (e.key === "End") setActive(enabled[enabled.length - 1]);
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") close(false);
    else return;
    e.preventDefault();
  };

  return (
    <div className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className={buttonClasses({ variant: size === "sm" ? "ghost" : "secondary", size, iconOnly: true })}
        onClick={() => (open ? close(false) : openAt(enabled[0] ?? 0))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openAt(e.key === "ArrowDown" ? enabled[0] : enabled[enabled.length - 1]);
          }
        }}
      >
        <Icon name={icon} size={size === "sm" ? 15 : 16} />
      </button>
      {open && (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          onKeyDown={onListKey}
          className="oxd-pop-in absolute right-0 top-full z-30 mt-1.5 w-56 rounded-xl border border-stone-200 bg-white p-1 shadow-lg shadow-stone-900/10"
        >
          {actions.map((a, i) => (
            <button
              key={a.key}
              type="button"
              role="menuitem"
              data-index={i}
              tabIndex={i === active ? 0 : -1}
              aria-disabled={a.disabled || undefined}
              onMouseEnter={() => !a.disabled && setActive(i)}
              onClick={() => {
                if (a.disabled) return;
                close();
                a.onSelect();
              }}
              className={cn(
                "flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] outline-none",
                a.disabled ? "cursor-not-allowed text-stone-400" : a.tone === "danger" ? "text-red-700 focus:bg-red-50" : "text-stone-800 focus:bg-stone-100"
              )}
            >
              {a.icon && <Icon name={a.icon} size={16} className="mt-px shrink-0" />}
              <span className="min-w-0">
                <span className="block font-medium">{a.label}</span>
                {a.disabled && a.hint && <span className="mt-0.5 block text-xs text-stone-500">{a.hint}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

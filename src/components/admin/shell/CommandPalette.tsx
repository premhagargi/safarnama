"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/admin/ui/cn";
import { Icon, type AdminIconName } from "@/components/admin/ui/Icon";
import { Kbd } from "@/components/admin/ui/Badge";
import { useDialog } from "@/components/admin/ui/use-dialog";
import { NAV_ITEMS } from "./nav";

type Command = { id: string; label: string; hint: string; icon: AdminIconName; href: string };

const SEARCH_TARGETS: Array<{ label: string; path: string; icon: AdminIconName }> = [
  { label: "Customers", path: "/admin/customers", icon: "customers" },
  { label: "Bookings", path: "/admin/bookings", icon: "bookings" },
  { label: "Support tickets", path: "/admin/tickets", icon: "support" },
  { label: "Refunds", path: "/admin/refunds", icon: "refunds" },
  { label: "Inquiries", path: "/admin/inquiries", icon: "inbox" },
];

function buildCommands(query: string): Command[] {
  const q = query.trim().toLowerCase();
  const pages = NAV_ITEMS.filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.keywords?.includes(q)
  ).map<Command>((item) => ({ id: `go:${item.href}`, label: item.label, hint: "Go to", icon: item.icon, href: item.href }));

  if (!q) return pages;
  const searches = SEARCH_TARGETS.map<Command>((t) => ({
    id: `search:${t.path}`,
    label: `Search ${t.label.toLowerCase()} for “${query.trim()}”`,
    hint: "Search",
    icon: t.icon,
    href: `${t.path}?q=${encodeURIComponent(query.trim())}`,
  }));
  return [...searches, ...pages];
}

/** ⌘K / Ctrl+K: jump to any page or search a list by name, email, booking or ticket number. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const panelRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const onDialogKeyDown = useDialog(true, panelRef, onClose);

  const commands = useMemo(() => buildCommands(query), [query]);
  const activeIndex = Math.min(active, Math.max(0, commands.length - 1));

  const run = (command: Command) => {
    onClose();
    router.push(command.href);
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + commands.length) % Math.max(1, commands.length));
    } else if (event.key === "Enter" && commands[activeIndex]) {
      event.preventDefault();
      run(commands[activeIndex]);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]">
      <div className="oxd-fade-in absolute inset-0 bg-crm-scrim/30" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Quick search"
        onKeyDown={onDialogKeyDown}
        className="oxd-pop-in relative w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-[0_24px_64px_rgb(28_25_23/0.25)]"
      >
        <div className="flex items-center gap-2.5 border-b border-stone-200 px-4">
          <Icon name="search" size={16} className="text-stone-500" />
          <input
            data-autofocus
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={commands[activeIndex] ? `${listId}-${activeIndex}` : undefined}
            aria-label="Search or jump to a page"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder="Search guests, bookings, tickets, pages"
            className="h-12 flex-1 bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-400"
          />
          <span className="hidden sm:inline-flex">
            <Kbd>Esc</Kbd>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 h-10 cursor-pointer rounded-lg px-2 text-[14px] font-medium text-stone-600 sm:hidden"
          >
            Cancel
          </button>
        </div>
        <ul id={listId} role="listbox" aria-label="Results" className="max-h-[min(60dvh,26rem)] overflow-y-auto p-1.5 sm:max-h-80">
          {commands.length === 0 ? (
            <li className="px-3 py-6 text-center text-[13px] text-stone-500">No matching pages</li>
          ) : (
            commands.map((command, index) => (
              <li
                key={command.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActive(index)}
                onClick={() => run(command)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-[14px] sm:py-2 sm:text-[13px]",
                  index === activeIndex ? "bg-stone-100 text-stone-900" : "text-stone-700"
                )}
              >
                <Icon name={command.icon} size={16} className="text-stone-500" />
                <span className="flex-1 truncate">{command.label}</span>
                <span className="text-xs text-stone-500">{command.hint}</span>
              </li>
            ))
          )}
        </ul>
        <div className="hidden items-center gap-3 border-t border-stone-100 bg-stone-50 px-4 py-2 text-xs text-stone-500 sm:flex">
          <span className="inline-flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to move
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd>↵</Kbd> to open
          </span>
        </div>
      </div>
    </div>
  );
}

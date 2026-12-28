"use client";

import { useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { Button } from "./Button";
import { useDialog } from "./use-dialog";

type DrawerProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  /** Header actions next to the close button (e.g. "Open customer"). */
  headerActions?: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg";
  children: ReactNode;
};

/** Right-hand slide-over for record detail. Escape closes, focus moves in and back. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  badge,
  headerActions,
  footer,
  size = "md",
  children,
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onKeyDown = useDialog(open, panelRef, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="oxd-fade-in absolute inset-0 bg-crm-scrim/25" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={cn(
          "oxd-drawer-in absolute inset-y-0 right-0 flex w-full flex-col border-l border-stone-200 bg-white shadow-[0_8px_40px_rgb(28_25_23/0.16)] outline-none",
          size === "lg" ? "sm:max-w-2xl" : "sm:max-w-xl"
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-stone-200 px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id={titleId} className="line-clamp-2 text-[15px] font-semibold leading-snug text-stone-900">
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && <div className="mt-0.5 text-[13px] text-stone-500">{subtitle}</div>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            <Button variant="ghost" size="sm" icon="close" onClick={onClose} aria-label="Close panel" />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5 sm:py-4">{children}</div>
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

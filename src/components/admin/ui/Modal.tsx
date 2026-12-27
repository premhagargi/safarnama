"use client";

import { useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { Button } from "./Button";
import { useDialog } from "./use-dialog";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** Destructive confirmations get a red title accent. */
  tone?: "default" | "danger";
  /**
   * While an action is in flight (a refund, a payment being recorded), the
   * dialog can't be dismissed, so its outcome is always seen.
   */
  busy?: boolean;
  /** For dialogs that must be answered (signing in again): no close button, Escape does nothing. */
  dismissible?: boolean;
  children?: ReactNode;
};

const SIZES = { sm: "sm:max-w-sm", md: "sm:max-w-md", lg: "sm:max-w-xl" } as const;

/** Centered dialog; a bottom sheet on phones. Escape closes, focus moves in and back. */
export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  size = "md",
  tone = "default",
  busy = false,
  dismissible = true,
  children,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const canClose = dismissible && !busy;
  const requestClose = () => {
    if (canClose) onClose();
  };
  const onKeyDown = useDialog(open, panelRef, requestClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div className="oxd-fade-in absolute inset-0 bg-crm-scrim/30" onClick={requestClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        aria-busy={busy || undefined}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={cn(
          "oxd-pop-in relative flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-stone-200 bg-white shadow-[0_16px_48px_rgb(28_25_23/0.2)] outline-none sm:rounded-2xl",
          SIZES[size]
        )}
      >
        <header className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0">
            <h2
              id={titleId}
              className={cn("text-[15px] font-semibold", tone === "danger" ? "text-red-800" : "text-stone-900")}
            >
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-1 text-[13px] text-stone-500">
                {description}
              </p>
            )}
          </div>
          {dismissible && (
            <Button variant="ghost" size="sm" icon="close" onClick={onClose} disabled={busy} aria-label="Close dialog" />
          )}
        </header>
        {children && <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>}
        {footer && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-100 px-5 py-3.5">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const EXIT_DURATION_MS = 220;

export type ModalSize = "sm" | "md" | "lg";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  size?: ModalSize;
  /** Accessible title id (recommended) or fallback label */
  labelledBy?: string;
  ariaLabel?: string;
  /** Prevents Escape / backdrop / close button dismissal while submitting */
  busy?: boolean;
  /** Disable closing when clicking backdrop (recommended for destructive or long forms) */
  closeOnBackdrop?: boolean;
  /** Render a pinned header bar with border; if omitted, close button floats top-right */
  header?: React.ReactNode;
  /** Render a pinned footer bar; use <ModalFooter> inside or pass directly */
  footer?: React.ReactNode;
  /** Body padding override (default: "p-5 sm:p-8" when headerless, "p-5 sm:p-6" with header) */
  bodyClassName?: string;
  /** Optional z-index class (default: "z-[250]") */
  zIndexClassName?: string;
  closeAriaLabel?: string;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-3xl",
};

/**
 * Shared accessible Modal primitive (WAI-ARIA APG Dialog pattern + Option A concentric geometry).
 * - Mobile (<640px): silky-smooth bottom sheet (rounded-t-3xl), content-sized up to 88svh
 * - Desktop (>=640px): centered 12px (rounded-xl) dialog
 * - GPU-composited enter & exit animations, focus trap, Escape, body scroll lock, focus restoration
 */
export function Modal({
  isOpen,
  onClose,
  children,
  size = "md",
  labelledBy,
  ariaLabel,
  busy = false,
  closeOnBackdrop = true,
  header,
  footer,
  bodyClassName,
  zIndexClassName = "z-[250]",
  closeAriaLabel = "Close dialog",
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const [rendered, setRendered] = useState(isOpen);
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);

  onCloseRef.current = onClose;
  busyRef.current = busy;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Coordinate smooth enter / exit lifecycle before unmounting
  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (!rendered) return;
    setClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, EXIT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen, rendered]);

  // Scroll lock, focus entry, focus trap, Escape, and focus restoration
  useEffect(() => {
    if (!rendered || !mounted) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const rafId = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      if (panel.contains(document.activeElement)) return;
      const autoFocused = panel.querySelector<HTMLElement>("[autofocus]");
      if (autoFocused && !autoFocused.hasAttribute("disabled")) {
        autoFocused.focus();
        return;
      }
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!busyRef.current) {
          e.preventDefault();
          onCloseRef.current();
        }
        return;
      }

      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;

      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

      if (focusables.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (active === first || !panel.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
      const prev = previousFocusRef.current;
      if (prev && typeof prev.focus === "function" && document.contains(prev)) {
        prev.focus();
      }
    };
  }, [rendered, mounted]);

  if (!rendered || !mounted) return null;

  const hasHeader = Boolean(header);
  const resolvedBodyPadding =
    bodyClassName ?? (hasHeader ? "p-5 sm:p-6" : "px-5 pb-6 pt-5 sm:p-8");

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-label={!labelledBy ? ariaLabel : undefined}
      data-lenis-prevent
      className={`fixed inset-0 ${zIndexClassName} flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto`}
    >
      {/* Brand charcoal backdrop */}
      <div
        data-closing={closing ? "true" : "false"}
        className="oxd-modal-backdrop fixed inset-0 bg-night-900/65 backdrop-blur-xs"
        onClick={() => {
          if (closeOnBackdrop && !busy) onClose();
        }}
        aria-hidden="true"
      />

      {/* Mobile: content-sized bottom sheet (rounded-t-3xl); Desktop: Option A 12px dialog */}
      <div
        ref={panelRef}
        tabIndex={-1}
        data-closing={closing ? "true" : "false"}
        className={`oxd-modal-panel relative sm:my-auto flex flex-col w-full ${SIZE_CLASSES[size]} max-h-[88svh] sm:max-h-[90vh] overflow-hidden rounded-t-3xl sm:rounded-xl border border-b-0 sm:border-b border-paper-line bg-paper-0 text-ink shadow-2xl outline-none`}
      >
        {/* Subtle mobile sheet drag-handle indicator */}
        <div className="flex justify-center pt-2.5 sm:hidden shrink-0" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-paper-line" />
        </div>

        {hasHeader ? (
          <div className="flex items-center justify-between gap-4 border-b border-paper-line bg-paper-50/75 px-5 py-3.5 sm:py-4 sm:px-6 shrink-0">
            <div className="min-w-0 flex-1">{header}</div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label={closeAriaLabel}
              className="-mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-paper-100 hover:text-ink transition-colors disabled:opacity-50 cursor-pointer"
            >
              <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={closeAriaLabel}
            className="absolute right-3 top-3 sm:right-4 sm:top-4 z-10 grid h-10 w-10 place-items-center rounded-lg text-ink-muted hover:bg-paper-100 hover:text-ink transition-colors disabled:opacity-50 cursor-pointer"
          >
            <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}

        {/* Scrollable body */}
        <div className={`flex-1 overflow-y-auto overscroll-contain ${resolvedBodyPadding}`}>
          {children}
        </div>

        {/* Optional pinned footer */}
        {footer ? (
          <div className="border-t border-paper-line bg-paper-50/75 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4 sm:px-6 shrink-0">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}

interface ModalFooterProps {
  children: React.ReactNode;
  /**
   * - "split": 50/50 equal-width grid (ideal for compact dialogs & mobile confirmations)
   * - "end": right-aligned auto-width on desktop, full-width stacked on mobile (Apple HIG / M3)
   * - "between": secondary utility buttons on left, primary confirmation on right
   */
  layout?: "split" | "end" | "between";
  className?: string;
}

/**
 * Standardized modal button group enforcing 12px (gap-3) spacing and consistent alignment.
 */
export function ModalFooter({
  children,
  layout = "end",
  className = "",
}: ModalFooterProps) {
  const layoutClass =
    layout === "split"
      ? "grid grid-cols-2 gap-3"
      : layout === "between"
      ? "flex flex-wrap items-center justify-between gap-3"
      : "flex flex-col-reverse sm:flex-row sm:justify-end gap-3";

  return <div className={`${layoutClass} ${className}`}>{children}</div>;
}

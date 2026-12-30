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

const EXIT_DURATION_MS = 550;

export type ModalSize = "sm" | "md" | "reading" | "lg" | "scene";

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
  /**
   * The body opens on a full-bleed photo. On phones the drag handle then floats
   * over the photo instead of sitting on its own strip, so the picture runs
   * right to the sheet's rounded top edge with no band of paper above it.
   */
  mediaTop?: boolean;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  reading: "max-w-[720px]",
  lg: "max-w-3xl",
  /** A picture beside a form. */
  scene: "max-w-[860px]",
};

/**
 * Shared accessible Modal primitive (WAI-ARIA APG Dialog pattern + Option A concentric geometry).
 * - Mobile (<640px): silky-smooth bottom sheet (rounded-t-[32px]), content-sized up to 88svh
 * - Desktop (>=640px): centered 28px (rounded-[28px]) dialog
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
  mediaTop = false,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const [rendered, setRendered] = useState(isOpen);
  const [closing, setClosing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  const dragStartYRef = useRef<number | null>(null);
  const dragOffsetYRef = useRef(0);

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
      dragStartYRef.current = null;
      dragOffsetYRef.current = 0;
      if (panelRef.current) {
        panelRef.current.style.transform = "";
        panelRef.current.style.transition = "";
      }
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
      // Focus the dialog container itself instead of auto-focusing text inputs,
      // preventing mobile virtual keyboards from popping up while the sheet opens.
      panel.focus({ preventScroll: true });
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

  const handleSheetTouchStart = (e: React.TouchEvent) => {
    if (busyRef.current || closing || window.innerWidth >= 640) return;
    if (e.touches.length !== 1) return;
    dragStartYRef.current = e.touches[0].clientY;
    dragOffsetYRef.current = 0;
    if (panelRef.current) {
      panelRef.current.style.transition = "none";
    }
  };

  const handleSheetTouchMove = (e: React.TouchEvent) => {
    if (dragStartYRef.current === null || !panelRef.current) return;
    const dy = Math.max(0, e.touches[0].clientY - dragStartYRef.current);
    dragOffsetYRef.current = dy;
    panelRef.current.style.transform = dy > 0 ? `translate3d(0, ${dy}px, 0)` : "";
  };

  const handleSheetTouchEnd = () => {
    if (dragStartYRef.current === null || !panelRef.current) return;
    const dy = dragOffsetYRef.current;
    dragStartYRef.current = null;
    dragOffsetYRef.current = 0;
    panelRef.current.style.transition = "transform var(--transition-duration-base) var(--ease-emphasis)";
    if (dy > 90 && !busyRef.current) {
      panelRef.current.style.transform = "";
      panelRef.current.style.transition = "";
      onCloseRef.current();
    } else {
      panelRef.current.style.transform = "";
    }
  };

  const hasHeader = Boolean(header);
  const resolvedBodyPadding =
    bodyClassName ?? (hasHeader ? "p-5 sm:p-6" : "px-5 pb-6 pt-5 sm:p-8");

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-label={!labelledBy ? ariaLabel : undefined}
      className={`fixed inset-0 ${zIndexClassName} flex items-end sm:items-center justify-center p-0 sm:p-6 overflow-y-auto overscroll-contain`}
    >
      {/* Brand charcoal backdrop */}
      <div
        data-closing={closing ? "true" : "false"}
        className="oxd-modal-backdrop fixed inset-0 bg-night-900/70 lg:bg-night-900/65 lg:backdrop-blur-xs"
        onClick={() => {
          if (closeOnBackdrop && !busy) onClose();
        }}
        aria-hidden="true"
      />

      {/* Mobile: content-sized bottom sheet (rounded-t-[32px]); Desktop: 28px dialog */}
      <div
        ref={panelRef}
        tabIndex={-1}
        data-closing={closing ? "true" : "false"}
        className={`oxd-modal-panel relative sm:my-auto flex flex-col w-full ${SIZE_CLASSES[size]} max-h-[88svh] sm:max-h-[90vh] overflow-hidden rounded-t-[32px] sm:rounded-[28px] border border-b-0 sm:border-b border-paper-line ${mediaTop && !hasHeader ? "max-sm:border-0" : ""} bg-paper-0 text-ink shadow-2xl outline-none`}
      >
        {/* Subtle mobile sheet drag-handle indicator (swipe down to dismiss) */}
        <div
          className={
            mediaTop && !hasHeader
              ? "absolute inset-x-0 top-0 z-20 mx-auto flex w-28 justify-center pt-2.5 pb-3 sm:hidden touch-none"
              : hasHeader
                ? // Same surface as the header under it, so the top of the sheet reads as one piece.
                  "flex justify-center bg-paper-50/75 pt-3 pb-1 sm:hidden shrink-0 touch-none"
                : "flex justify-center pt-3 pb-1 sm:hidden shrink-0 touch-none"
          }
          aria-hidden="true"
          onTouchStart={handleSheetTouchStart}
          onTouchMove={handleSheetTouchMove}
          onTouchEnd={handleSheetTouchEnd}
        >
          <span
            className={
              mediaTop && !hasHeader
                ? "h-1 w-10 rounded-full bg-white/85 shadow-[0_0_0_0.5px_rgb(0_0_0/0.12),0_1px_3px_rgb(0_0_0/0.3)]"
                : "h-1 w-10 rounded-full bg-paper-line"
            }
          />
        </div>

        {hasHeader ? (
          <div
            className="border-b border-paper-line bg-paper-50/75 px-5 pt-1.5 pb-3.5 sm:py-4 sm:px-6 shrink-0 touch-none sm:touch-auto"
            onTouchStart={handleSheetTouchStart}
            onTouchMove={handleSheetTouchMove}
            onTouchEnd={handleSheetTouchEnd}
          >
            <div className="min-w-0">{header}</div>
          </div>
        ) : null}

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

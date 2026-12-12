"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type Ref, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { isSafeLink } from "@/lib/newsletter/blocks";

/** A textarea that grows with its text, so typing never adds a scrollbar or moves the caret out of view. */
export function AutoTextarea({
  className,
  value,
  ref: outerRef,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string; ref?: Ref<HTMLTextAreaElement | null> }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={(el) => {
        ref.current = el;
        if (typeof outerRef === "function") outerRef(el);
        else if (outerRef) (outerRef as { current: HTMLTextAreaElement | null }).current = el;
      }}
      rows={1}
      value={value}
      className={cn("block w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-stone-400", className)}
      {...props}
    />
  );
}

/** "onex.com/trips" becomes "https://onex.com/trips"; anything already with a scheme is left alone. */
export function normaliseLink(raw: string): string {
  const v = raw.trim();
  if (!v || /^[a-z][a-z0-9+.-]*:/i.test(v)) return v;
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(v)) return `https://${v}`;
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return `mailto:${v}`;
  return v;
}

/**
 * A link field that only hands valid links (or nothing) to the document, so
 * autosave never stores a half-typed address. What's typed stays on screen;
 * a plain-language error shows on blur if it still isn't a link. The error
 * line always takes its space, so it never pushes the layout.
 */
export function LinkInput({
  value,
  onCommit,
  label,
  placeholder = "https://",
  className,
  check = isSafeLink,
  message = "Use a full link, like https://onexdestiny.com/trips",
}: {
  value: string;
  onCommit: (v: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
  check?: (v: string) => boolean;
  message?: string;
}) {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(false);
  const id = useId();
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);

  const ok = (v: string) => !v.trim() || check(normaliseLink(v));
  const invalid = shown && !ok(text);

  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="url"
        inputMode="url"
        spellCheck={false}
        autoComplete="off"
        value={text}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        aria-describedby={`${id}-err`}
        onFocus={() => (focused.current = true)}
        onChange={(e) => {
          setText(e.target.value);
          const n = normaliseLink(e.target.value);
          if (!e.target.value.trim()) onCommit("");
          else if (check(n) && /^[a-z]+:/i.test(e.target.value.trim())) onCommit(n);
        }}
        onBlur={() => {
          focused.current = false;
          const n = normaliseLink(text);
          if (ok(text)) {
            setText(n);
            onCommit(n);
            setShown(false);
          } else setShown(true);
        }}
        className={cn(
          "h-8 w-full rounded-md border bg-white px-2.5 text-[13px] text-stone-800 outline-none transition-colors placeholder:text-stone-400 focus:border-stone-400",
          invalid ? "border-red-300" : "border-stone-200"
        )}
      />
      <p id={`${id}-err`} className="h-4 pt-0.5 text-[11px] leading-4 text-red-700" aria-live="polite">
        {invalid ? message : ""}
      </p>
    </div>
  );
}

/** Wrap the selected text in a textarea with markdown marks and keep the selection on the text. */
export function wrapSelection(el: HTMLTextAreaElement, before: string, after: string, fallback: string): { value: string; start: number; end: number } {
  const { selectionStart: s, selectionEnd: e, value } = el;
  const inner = value.slice(s, e) || fallback;
  const next = value.slice(0, s) + before + inner + after + value.slice(e);
  return { value: next, start: s + before.length, end: s + before.length + inner.length };
}

export function insertAt(el: HTMLTextAreaElement, text: string): { value: string; start: number; end: number } {
  const { selectionStart: s, selectionEnd: e, value } = el;
  return { value: value.slice(0, s) + text + value.slice(e), start: s + text.length, end: s + text.length };
}

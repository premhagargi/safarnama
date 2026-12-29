"use client";

import { useState, type Ref } from "react";
import s from "./sign-in.module.css";

const PLACES = [0, 1, 2, 3, 4, 5];

/**
 * Six boxes drawn over one real field, so the phone's own code suggestion, a
 * paste, a password manager and a screen reader all meet an ordinary field.
 */
export function CodeField({ value, onChange, look, busy, ref }: { value: string; onChange: (typed: string) => void; look: "plain" | "wrong" | "right"; busy: boolean; ref?: Ref<HTMLInputElement> }) {
  const [on, setOn] = useState(false);
  const here = on && !busy && look !== "right" ? Math.min(value.length, 5) : -1;
  return (
    <div className={s.code} data-look={look}>
      {PLACES.map((i) => (
        <span key={i} aria-hidden="true" className={s.box} data-filled={value[i] ? true : undefined} data-here={i === here || undefined} style={{ "--at": i, "--from": 2.5 - i, "--late": Math.abs(i - 2.5) } as React.CSSProperties}>
          {value[i] ? <span className={s.digit}>{value[i]}</span> : i === here ? <span className={s.caret} /> : null}
        </span>
      ))}
      <input
        ref={ref}
        id="auth-code"
        data-first
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="6-digit code from the email"
        aria-describedby="auth-code-status"
        aria-invalid={look === "wrong" || undefined}
        // Room for "482 913" or a whole pasted line; only the digits are kept.
        maxLength={60}
        value={value}
        // Not disabled: that would drop the focus and close the phone's keyboard between tries.
        readOnly={busy || look === "right"}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        onSelect={(e) => {
          // The next digit always goes at the end, wherever the boxes were tapped.
          const { selectionStart: from, selectionEnd: to } = e.currentTarget;
          const end = e.currentTarget.value.length;
          if (from === to && from !== end) e.currentTarget.setSelectionRange(end, end);
        }}
      />
    </div>
  );
}

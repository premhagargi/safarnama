"use client";

import { toast } from "sonner";
import { Button } from "./Button";

/** Copies `value` to the clipboard and confirms with a toast. Icon-only unless a label is given. */
export function CopyButton({ value, label, what }: { value: string; label?: string; what: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${what} copied`);
    } catch {
      toast.error(`Couldn't copy ${what.toLowerCase()}`, { description: "Select the text and copy it manually." });
    }
  };
  return (
    <Button size="sm" variant="ghost" icon="copy" onClick={copy} aria-label={label ? undefined : `Copy ${what.toLowerCase()}`}>
      {label}
    </Button>
  );
}

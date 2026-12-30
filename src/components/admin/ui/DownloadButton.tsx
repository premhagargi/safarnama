"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { downloadFromApi } from "@/lib/admin/ui/download";
import { toastError } from "@/lib/admin/error-toast";
import { Button, type ButtonVariant } from "./Button";

/** An export button: shows progress, saves the file, and says what went wrong if it couldn't. */
export function DownloadButton({
  href,
  fallbackName,
  what,
  variant = "secondary",
  size,
  children,
}: {
  href: string;
  fallbackName: string;
  /** Names the export in messages, e.g. "the bookings export". */
  what: string;
  variant?: ButtonVariant;
  size?: "sm";
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const name = await downloadFromApi(href, fallbackName);
      toast.success(`Downloaded ${name}`);
    } catch (e) {
      toastError(`Couldn't download ${what}`, e, { retry: () => void run() });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button variant={variant} size={size} icon="download" loading={busy} onClick={run}>
      {children}
    </Button>
  );
}

import React from "react";
import { getStatusMeta } from "@/lib/admin/status";

interface StatusBadgeProps {
  status: string;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const meta = getStatusMeta(status);
  return (
    <span
      className={`inline-flex items-center rounded-[var(--radius-control)] border px-2 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap ${meta.className}`}
    >
      {label ?? meta.label}
    </span>
  );
}

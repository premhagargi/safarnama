import type { ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { Icon, type AdminIconName } from "./Icon";

type CalloutTone = "info" | "success" | "warning" | "danger";

const TONES: Record<CalloutTone, { box: string; icon: AdminIconName; iconColor: string }> = {
  info: { box: "border-stone-200 bg-stone-50 text-stone-700", icon: "alert", iconColor: "text-stone-500" },
  success: { box: "border-emerald-200 bg-emerald-50 text-emerald-900", icon: "checkCircle", iconColor: "text-emerald-600" },
  warning: { box: "border-amber-200 bg-amber-50 text-amber-900", icon: "alertTriangle", iconColor: "text-amber-600" },
  danger: { box: "border-red-200 bg-red-50 text-red-900", icon: "alert", iconColor: "text-red-600" },
};

/** Inline message. Danger callouts are announced (role="alert"); others are polite. */
export function Callout({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: CalloutTone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex gap-2.5 rounded-lg border px-3 py-2.5 text-[13px]", t.box, className)}
    >
      <Icon name={t.icon} size={16} className={cn("mt-0.5 shrink-0", t.iconColor)} />
      <div className="min-w-0 space-y-0.5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="leading-relaxed">{children}</div>}
      </div>
    </div>
  );
}

import type { ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { Icon, type AdminIconName } from "./Icon";

type Tone = "info" | "warning" | "success";
const TONES: Record<Tone, { box: string; icon: string }> = {
  info: { box: "border-stone-200 bg-stone-50 text-stone-700", icon: "text-stone-500" },
  warning: { box: "border-amber-200 bg-amber-50 text-amber-950", icon: "text-amber-600" },
  success: { box: "border-emerald-200 bg-emerald-50 text-emerald-950", icon: "text-emerald-600" },
};

/** One-line notice across the top of an editor, with its actions on the right. */
export function Banner({ tone, icon, text, children }: { tone: Tone; icon: AdminIconName; text: ReactNode; children?: ReactNode }) {
  return (
    <div
      role={tone === "warning" ? "alert" : "status"}
      className={cn("oxd-fade-in flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3.5 py-2.5 text-[13px]", TONES[tone].box)}
    >
      <Icon name={icon} size={16} className={cn("shrink-0", TONES[tone].icon)} />
      <div className="min-w-0 flex-1">{text}</div>
      {children && <div className="flex gap-2">{children}</div>}
    </div>
  );
}

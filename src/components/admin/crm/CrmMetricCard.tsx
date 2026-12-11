import React from "react";
import { Icon } from "@/components/ui/Icon";

interface CrmMetricCardProps {
  title: string;
  value: string | number;
  /** A real period-over-period trend (e.g. "+14.2%"). Omit unless the value is actually computed — never fabricate one. */
  delta?: string;
  isPositive?: boolean;
  /** A neutral secondary figure that is NOT a trend (e.g. "18 / 40 seats"). Rendered without an up/down arrow. */
  chip?: string;
  subtext?: string;
  icon?: React.ReactNode;
}

export function CrmMetricCard({
  title,
  value,
  delta,
  isPositive = true,
  chip,
  subtext,
  icon,
}: CrmMetricCardProps) {
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-modal)] border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{title}</p>
        {icon && (
          <div className="grid h-9 w-9 place-items-center rounded-[var(--radius-control)] border border-slate-100 bg-slate-50 text-slate-600">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-2.5 flex-wrap">
        <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {value}
        </span>
        {delta && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-[var(--radius-control)] border px-1.5 py-0.5 text-[0.6875rem] font-semibold ${
              isPositive
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-red-50 text-red-700 border-red-200"
            }`}
          >
            <Icon name={isPositive ? "arrowUp" : "arrowDown"} size={11} strokeWidth={2.2} />
            <span>{delta}</span>
          </span>
        )}
        {!delta && chip && (
          <span className="inline-flex items-center rounded-[var(--radius-control)] border border-slate-200 bg-slate-50 px-2 py-0.5 text-[0.6875rem] font-medium text-slate-600">
            {chip}
          </span>
        )}
      </div>

      {subtext && <p className="mt-1.5 text-xs text-slate-500">{subtext}</p>}
    </div>
  );
}

import React from "react";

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
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
        {icon && (
          <div className="grid h-9 w-9 place-items-center rounded-lg border border-slate-100 bg-slate-50 text-slate-600">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-2.5">
        <span className="font-[family-name:var(--font-mono)] text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {value}
        </span>
        {delta && (
          <span
            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[0.6875rem] font-semibold ${
              isPositive
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-rose-50 text-rose-700 border border-rose-200"
            }`}
          >
            {isPositive ? "↑ " : "↓ "}
            {delta}
          </span>
        )}
        {!delta && chip && (
          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[0.6875rem] font-semibold text-slate-600">
            {chip}
          </span>
        )}
      </div>

      {subtext && <p className="mt-1.5 text-xs text-slate-500">{subtext}</p>}
    </div>
  );
}

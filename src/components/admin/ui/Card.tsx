import type { ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";

export function Card({
  className,
  children,
  "aria-labelledby": labelledBy,
}: {
  className?: string;
  children: ReactNode;
  "aria-labelledby"?: string;
}) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={cn(
        "min-w-0 rounded-xl border border-stone-200 bg-white shadow-[0_1px_2px_rgb(28_25_23/0.04)]",
        className
      )}
    >
      {children}
    </section>
  );
}

export function CardHeader({
  title,
  description,
  action,
  id,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <header
      className={cn("flex items-start justify-between gap-3 border-b border-stone-100 px-4 py-3 sm:px-5", className)}
    >
      <div className="min-w-0">
        <h2 id={id} className="text-[13px] font-semibold text-stone-900">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-xs text-stone-500">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </header>
  );
}

export function CardBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("px-4 py-4 sm:px-5", className)}>{children}</div>;
}

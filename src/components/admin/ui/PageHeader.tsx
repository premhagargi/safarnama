import type { ReactNode } from "react";

/**
 * The page title row: the title, an optional count beside it, and the page's actions on the
 * same line. Pages explain themselves through their content, so there is no paragraph under
 * the title. On phones the actions keep their icons and drop their words (still read out).
 */
export function PageHeader({
  title,
  count,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  /** A live figure that belongs to the title, e.g. "128" subscribers. */
  count?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1">{eyebrow}</div>}
        <h1 className="flex items-baseline gap-2 truncate text-[19px] font-semibold tracking-tight text-stone-900 sm:text-[22px]">
          <span className="truncate">{title}</span>
          {count !== undefined && count !== null && (
            <span className="oxd-num shrink-0 text-[15px] font-medium text-stone-500 sm:text-base">{count}</span>
          )}
        </h1>
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 max-sm:[&_.oxd-label]:sr-only max-sm:[&>a]:px-2.5 max-sm:[&>button]:px-2.5">
          {actions}
        </div>
      )}
    </div>
  );
}

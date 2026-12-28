"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { errorMessage } from "@/lib/admin/ui/errors";
import { Icon, type AdminIconName } from "./Icon";
import { Button } from "./Button";

export function EmptyState({
  icon = "inbox",
  title,
  description,
  action,
  className,
}: {
  icon?: AdminIconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="grid h-10 w-10 place-items-center rounded-xl border border-stone-200 bg-stone-50 text-stone-500">
        <Icon name={icon} size={18} />
      </div>
      <p className="mt-3 text-sm font-medium text-stone-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-stone-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Couldn't load this view",
  error,
  onRetry,
  className,
}: {
  title?: string;
  error: unknown;
  /** May return a promise (a refetch): the button shows a spinner until it settles. */
  onRetry?: () => unknown;
  className?: string;
}) {
  const [retrying, setRetrying] = useState(false);
  const retry = () => {
    if (!onRetry || retrying) return;
    const result = onRetry();
    if (result && typeof (result as Promise<unknown>).finally === "function") {
      setRetrying(true);
      void (result as Promise<unknown>).finally(() => setRetrying(false));
    }
  };
  return (
    <div role="alert" className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="grid h-10 w-10 place-items-center rounded-xl border border-red-200 bg-red-50 text-red-700">
        <Icon name="alert" size={18} />
      </div>
      <p className="mt-3 text-sm font-medium text-stone-900">{title}</p>
      <p className="mt-1 max-w-sm text-[13px] text-stone-500">{errorMessage(error)}</p>
      {onRetry && (
        <Button className="mt-4" size="sm" icon="refresh" loading={retrying} onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}

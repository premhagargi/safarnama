"use client";

import { useEffect } from "react";
import { Card } from "@/components/admin/ui/Card";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Icon } from "@/components/admin/ui/Icon";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[admin] route error", error);
  }, [error]);

  return (
    <Card className="mx-auto max-w-lg">
      <div role="alert" className="flex flex-col items-center px-6 py-12 text-center">
        <div className="grid h-10 w-10 place-items-center rounded-xl border border-red-200 bg-red-50 text-red-700">
          <Icon name="alert" size={18} />
        </div>
        <h1 className="mt-3 text-[15px] font-semibold text-stone-900">This page hit an error</h1>
        <p className="mt-1 max-w-sm text-[13px] text-stone-500">
          Nothing was changed. Try again, or go back to the dashboard.
        </p>
        {error.digest && <p className="mt-2 text-xs text-stone-400">Reference {error.digest}</p>}
        <div className="mt-5 flex gap-2">
          <Button variant="primary" icon="refresh" onClick={reset}>
            Try again
          </Button>
          <ButtonLink href="/admin/dashboard">Dashboard</ButtonLink>
        </div>
      </div>
    </Card>
  );
}

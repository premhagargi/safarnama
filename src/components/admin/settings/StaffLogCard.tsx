"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { formatDateTime } from "@/lib/admin/ui/format";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Button } from "@/components/admin/ui/Button";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type Item = { id: string; at: string; staffEmail: string; action: string; target: string | null };
type Log = { ready: boolean; items: Item[] };

/** Plain words for the logged method and path, e.g. "PATCH /api/admin/bookings/OXD-BK-1/" -> "Changed booking OXD-BK-1". */
function describe(action: string): string {
  const m = /^(POST|PATCH|PUT|DELETE) \/api\/admin\/([^/]+)\/?([^/]*)\/?(.*)$/.exec(action);
  if (!m) return action;
  const [, method, area, id, rest] = m;
  const verb = method === "DELETE" ? "Removed" : method === "POST" ? (rest ? "Ran" : "Added") : "Changed";
  const thing = area.replace(/-/g, " ").replace(/s$/, "");
  return [verb, rest ? rest.replace(/\/$/, "").replace(/[-/]/g, " ") + " on" : null, thing, id].filter(Boolean).join(" ");
}

/** The latest changes staff made, and a way to end a lost device's session. */
export function StaffLogCard() {
  const log = useQuery({
    queryKey: ["admin", "staff-log"] as const,
    queryFn: () => api<Log>("/api/admin/staff-log"),
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2,
  });
  const [busy, setBusy] = useState(false);
  if (log.error instanceof ApiError && log.error.status === 403) return null;

  const everywhere = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api("/api/admin/auth/logout", { method: "POST", body: { everywhere: true } });
      window.location.assign("/admin/");
    } catch {
      toast.error("Couldn't sign out just now. Try again.");
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Staff activity"
        description={log.data ? (log.data.ready ? "Latest changes in the CRM" : "Starts once the staff log SQL file has run") : "Loading…"}
        action={
          <Button size="sm" variant="secondary" loading={busy} onClick={everywhere}>
            Sign out everywhere
          </Button>
        }
      />
      {!log.data ? (
        <CardBody>
          <LoadingArea label="Loading staff activity" className="min-h-24" />
        </CardBody>
      ) : log.data.items.length > 0 ? (
        <ul className="divide-y divide-stone-100">
          {log.data.items.map((i) => (
            <li key={i.id} className="flex items-baseline justify-between gap-4 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] text-stone-900">{describe(i.action)}</p>
                <p className="mt-0.5 truncate text-xs text-stone-500">{i.staffEmail}</p>
              </div>
              <time className="shrink-0 text-xs tabular-nums text-stone-500" dateTime={i.at}>
                {formatDateTime(i.at)}
              </time>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

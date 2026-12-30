"use client";

import { useQuery } from "@tanstack/react-query";
import { api, ApiError } from "@/lib/client-api";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type Item = { name: string; ok: boolean; detail: string };
type Setup = { settings: Item[]; sql: Item[] };

/**
 * What the live site still needs from the owner: server settings to fill in and
 * SQL files to run in Supabase. Shows only what's missing, so it shrinks to one line once done.
 */
export function SetupCard() {
  const query = useQuery({
    queryKey: ["admin", "setup"] as const,
    queryFn: () => api<Setup>("/api/admin/setup"),
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2,
  });
  if (query.error instanceof ApiError && query.error.status === 403) return null;

  const missing = query.data ? [...query.data.settings, ...query.data.sql].filter((i) => !i.ok) : [];

  return (
    <Card>
      <CardHeader
        title="Still to set up"
        description={query.data ? (missing.length ? `${missing.length} left` : "Everything is set up") : "Checking…"}
        action={
          <Button size="sm" icon="refresh" loading={query.isFetching} onClick={() => query.refetch()}>
            Check
          </Button>
        }
      />
      {query.isError ? (
        <CardBody>
          <p className="text-[13px] text-stone-600">Couldn&rsquo;t check just now. Press Check to try again.</p>
        </CardBody>
      ) : !query.data ? (
        <CardBody>
          <LoadingArea label="Checking setup" className="min-h-24" />
        </CardBody>
      ) : missing.length > 0 ? (
        <ul className="divide-y divide-stone-100" aria-live="polite">
          {missing.map((i) => (
            <li key={i.name} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-stone-900">{i.name}</p>
                <p className="mt-0.5 text-xs text-stone-500">{i.detail}</p>
              </div>
              <Badge tone="amber" dot>
                To do
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}

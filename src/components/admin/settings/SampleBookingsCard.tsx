"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { toastError } from "@/lib/admin/error-toast";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { focusFirstError } from "@/lib/admin/ui/focus-first-error";
import { formatInr, humanize, pluralize } from "@/lib/admin/ui/format";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Field, Input } from "@/components/admin/ui/Field";
import { Callout } from "@/components/admin/ui/Callout";
import { Modal } from "@/components/admin/ui/Modal";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type Summary = { count: number; email: string | null };
type Line = { bookingNumber: string; trip: string | null; status: string; paid: number; total: number; result: string };

const ENDPOINT = "/api/admin/sample-bookings";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Adds or removes the five OXD-BK-DEMO- bookings on one account, so the
 * trips list and invoices can be checked on the live site. Super admins only;
 * for anyone else the card doesn't render.
 */
export function SampleBookingsCard() {
  const qc = useQueryClient();
  const summary = useQuery({
    queryKey: crmKeys.sampleBookings(),
    queryFn: () => api<Summary>(ENDPOINT),
    retry: (n, e) => !(e instanceof ApiError && e.status === 403) && n < 2,
  });
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<"add" | "remove" | null>(null);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const addIntent = useIntentKey();
  const removeIntent = useIntentKey();

  if (summary.error instanceof ApiError && summary.error.status === 403) return null;

  const add = async (form: HTMLFormElement) => {
    if (busy) return;
    const value = email.trim().toLowerCase();
    if (!EMAIL.test(value)) {
      setFieldError("Enter the email address they sign in with");
      focusFirstError(form);
      return;
    }
    setFieldError(null);
    setFailure(null);
    setBusy("add");
    const body = { email: value, name: name.trim() };
    try {
      const res = await api<Summary & { lines: Line[] }>(ENDPOINT, { method: "POST", body, idempotencyKey: addIntent.keyFor(body) });
      addIntent.reset();
      setLines(res.lines);
      const added = res.lines.filter((l) => l.result === "added").length;
      toast.success(added ? `Added ${pluralize(added, "sample booking")}` : "They're already there", { description: value });
      qc.setQueryData<Summary>(crmKeys.sampleBookings(), { count: res.count, email: res.email });
    } catch (e) {
      reportIfSessionExpired(e);
      setFailure(errorMessage(e, "Couldn't add them. Try again."));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy("remove");
    try {
      const res = await api<{ bookings: number; invoices: number }>(ENDPOINT, {
        method: "DELETE",
        idempotencyKey: removeIntent.keyFor("remove"),
      });
      removeIntent.reset();
      setLines(null);
      setConfirming(false);
      toast.success(`Removed ${pluralize(res.bookings, "sample booking")}`);
      qc.setQueryData<Summary>(crmKeys.sampleBookings(), { count: 0, email: null });
    } catch (e) {
      toastError("Couldn't remove the sample bookings", e, {
        fallback: "Try again.",
        ifUnsure: "The answer was lost on the way back, so they may be gone. Refresh the page to check.",
      });
    } finally {
      setBusy(null);
    }
  };

  const data = summary.data;

  return (
    <Card>
      <CardHeader
        title="Sample bookings"
        description="Five bookings on one account for checking the trips list and invoices: two travelled, one confirmed, one with a deposit paid and one refunded."
      />
      <CardBody>
        {summary.error && !summary.data ? (
          <Callout tone="danger" title="Couldn't check for sample bookings">
            {errorMessage(summary.error)}{" "}
            <button type="button" className="font-medium underline underline-offset-2" onClick={() => summary.refetch()}>
              Try again
            </button>
          </Callout>
        ) : !data ? (
          <LoadingArea label="Checking sample bookings" className="min-h-24" />
        ) : data.count > 0 ? (
          <div className="space-y-4">
            <p className="max-w-2xl text-[13px] leading-relaxed text-stone-700">
              <span className="font-medium text-stone-900">{pluralize(data.count, "sample booking")}</span> on{" "}
              <span className="font-medium text-stone-900">{data.email}</span>. Sign in on the site with that address and open My trips
              to see them. They count in CRM totals until you remove them.
            </p>
            {lines && <Results lines={lines} />}
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/account/trips/" variant="secondary" external>
                Open My trips
              </ButtonLink>
              <Button variant="danger-soft" onClick={() => setConfirming(true)}>
                Remove sample bookings
              </Button>
            </div>
          </div>
        ) : (
          <form
            className="max-w-md space-y-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void add(e.currentTarget);
            }}
          >
            <Field label="Account email" hint="If no account uses this address yet, one is made." error={fieldError}>
              {(c) => (
                <Input
                  {...c}
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy === "add"}
                />
              )}
            </Field>
            <Field label="Name on the bookings" optional>
              {(c) => <Input {...c} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} disabled={busy === "add"} />}
            </Field>
            {failure && <Callout tone="danger">{failure}</Callout>}
            <Button type="submit" variant="primary" loading={busy === "add"}>
              Add sample bookings
            </Button>
          </form>
        )}
      </CardBody>

      <Modal
        open={confirming}
        busy={busy === "remove"}
        onClose={() => setConfirming(false)}
        size="sm"
        tone="danger"
        title="Remove the sample bookings?"
        description="Their payments, refunds and invoices go too. Real bookings aren't touched, and the account stays."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy === "remove"}>
              Keep them
            </Button>
            <Button variant="danger" loading={busy === "remove"} onClick={remove}>
              Remove
            </Button>
          </>
        }
      />
    </Card>
  );
}

function Results({ lines }: { lines: Line[] }) {
  return (
    <ul className="max-w-2xl divide-y divide-stone-100 rounded-lg border border-stone-200">
      {lines.map((l) => (
        <li key={l.bookingNumber} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-3.5 py-2.5 text-[13px]">
          <span className="min-w-0">
            <span className="font-medium text-stone-900">{l.trip ?? l.bookingNumber}</span>
            <span className="text-stone-600"> · {l.result === "added" ? humanize(l.status) : l.result}</span>
          </span>
          {l.result === "added" && (
            <span className="tabular-nums text-stone-600">
              {l.paid === l.total ? `${formatInr(l.paid)} paid` : `${formatInr(l.paid)} of ${formatInr(l.total)} paid`}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

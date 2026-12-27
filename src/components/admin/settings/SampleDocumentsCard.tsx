"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/client-api";
import { useIntentKey } from "@/lib/use-intent-key";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { toastError } from "@/lib/admin/error-toast";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { focusFirstError } from "@/lib/admin/ui/focus-first-error";
import { pluralize } from "@/lib/admin/ui/format";
import { Card, CardBody, CardHeader } from "@/components/admin/ui/Card";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Field, Input } from "@/components/admin/ui/Field";
import { Callout } from "@/components/admin/ui/Callout";
import { Modal } from "@/components/admin/ui/Modal";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type Summary = { count: number; email: string | null; keyReady?: boolean };
type Line = { bookingNumber: string; trip: string | null; what: string; result: string };

const ENDPOINT = "/api/admin/sample-documents";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** What the five sample bookings show, in the order they're made. */
const COVERS = [
  ["Thailand", "Everything sent; one name in a different order"],
  ["Dubai", "We apply: a visa ending before the trip, a photo to act on"],
  ["Vietnam", "A passport sent back; the e-visa not sent yet"],
  ["Malaysia", "The guest's eVISA in, waiting for a check"],
  ["Singapore", "Nothing sent, and no emergency contact"],
] as const;

/**
 * Five sample bookings with passports and visas in every state, on one
 * account, so the guest pages and the CRM can be checked without real
 * documents. Every scan is a drawing stamped SAMPLE.
 */
export function SampleDocumentsCard() {
  const qc = useQueryClient();
  const summary = useQuery({ queryKey: crmKeys.sampleDocuments(), queryFn: () => api<Summary>(ENDPOINT) });
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<"add" | "remove" | null>(null);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [confirming, setConfirming] = useState(false);
  const addIntent = useIntentKey();
  const removeIntent = useIntentKey();

  const refreshLists = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin", "documents"] }), qc.invalidateQueries({ queryKey: ["admin", "bookings"] })]);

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
    const body = { email: value };
    try {
      const res = await api<Summary & { lines: Line[] }>(ENDPOINT, { method: "POST", body, idempotencyKey: addIntent.keyFor(body) });
      addIntent.reset();
      setLines(res.lines);
      const added = res.lines.filter((l) => l.result === "added").length;
      toast.success(added ? `Added ${pluralize(added, "sample booking")}` : "They're already there", { description: value });
      qc.setQueryData<Summary>(crmKeys.sampleDocuments(), (old) => ({ ...old, count: res.count, email: res.email }));
      await refreshLists();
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
      const res = await api<{ bookings: number }>(ENDPOINT, { method: "DELETE", idempotencyKey: removeIntent.keyFor("remove") });
      removeIntent.reset();
      setLines(null);
      setConfirming(false);
      toast.success(`Removed ${pluralize(res.bookings, "sample booking")}`);
      qc.setQueryData<Summary>(crmKeys.sampleDocuments(), (old) => ({ ...old, count: 0, email: null }));
      await refreshLists();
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
  const skipped = lines?.filter((l) => l.result === "no departure to use") ?? [];

  return (
    <Card>
      <CardHeader
        title="Sample passports and visas"
        description="Five bookings abroad on one account, with passports and visas in every state, for checking the guest pages and this CRM. Scans are drawings stamped SAMPLE; no email goes out for them."
      />
      <CardBody>
        {summary.error && !summary.data ? (
          <Callout tone="danger" title="Couldn't check for sample passports">
            {errorMessage(summary.error)}{" "}
            <button type="button" className="font-medium underline underline-offset-2" onClick={() => summary.refetch()}>
              Try again
            </button>
          </Callout>
        ) : !data ? (
          <LoadingArea label="Checking sample passports" className="min-h-24" />
        ) : data.count > 0 ? (
          <div className="space-y-4">
            <p className="max-w-2xl text-[13px] leading-relaxed text-stone-700">
              <span className="font-medium text-stone-900">{pluralize(data.count, "sample booking")}</span> on{" "}
              <span className="font-medium text-stone-900">{data.email}</span>, numbered OXD-BK-DEMO-PV1 to PV5.
            </p>
            <Covers />
            {skipped.length > 0 && (
              <Callout tone="warning">
                {skipped.map((l) => l.trip ?? l.bookingNumber).join(", ")} had no departure far enough ahead, so {skipped.length === 1 ? "it was" : "they were"} left out.
              </Callout>
            )}
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/admin/documents/" variant="secondary">
                Open Travel documents
              </ButtonLink>
              <Button variant="danger-soft" onClick={() => setConfirming(true)}>
                Remove sample passports
              </Button>
            </div>
          </div>
        ) : data.keyReady === false ? (
          <Callout tone="warning">PII_KEY isn&rsquo;t set on the server, so passports can&rsquo;t be stored.</Callout>
        ) : (
          <form
            className="max-w-md space-y-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void add(e.currentTarget);
            }}
          >
            <Covers />
            <Field label="Account email" hint="The account must exist. Sign in on the site with it once if it's new." error={fieldError}>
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
            {failure && <Callout tone="danger">{failure}</Callout>}
            <Button type="submit" variant="primary" loading={busy === "add"}>
              Add sample passports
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
        title="Remove the sample passports?"
        description="The five sample bookings go, with their passports, visas and history. Real bookings and the account aren't touched."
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

function Covers() {
  return (
    <ul className="max-w-2xl divide-y divide-stone-100 rounded-lg border border-stone-200">
      {COVERS.map(([trip, what]) => (
        <li key={trip} className="flex flex-wrap items-baseline gap-x-2 px-3.5 py-2 text-[13px]">
          <span className="w-20 shrink-0 font-medium text-stone-900">{trip}</span>
          <span className="min-w-0 text-stone-600">{what}</span>
        </li>
      ))}
    </ul>
  );
}

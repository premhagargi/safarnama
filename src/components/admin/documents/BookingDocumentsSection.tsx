"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { formatDate, formatDateTime } from "@/lib/admin/ui/format";
import { docLabel } from "@/lib/documents/rules";
import { nameMatchText } from "@/lib/documents/names";
import { useIntentKey } from "@/lib/use-intent-key";
import { DrawerSection } from "@/components/admin/ui/DetailList";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { Field, Input } from "@/components/admin/ui/Field";
import { documentApi, type BookingDocument, type BookingDocuments, type BookingVisa, type Revealed } from "./api";


const VISA_WORDS: Record<BookingVisa["status"], { text: string; tone: "green" | "red" | "amber" | "neutral" }> = {
  NOT_STARTED: { text: "Not started", tone: "neutral" },
  SUBMITTED: { text: "To act on", tone: "amber" },
  APPLIED: { text: "Applied", tone: "amber" },
  APPROVED: { text: "Approved", tone: "green" },
  REJECTED: { text: "Needs action", tone: "red" },
};

/** One traveller's visa: what's in, and the one next step for the team. Every open and change is logged. */
function VisaRow({ bookingNumber, index, route, visa, tripEnd, onChanged }: {
  bookingNumber: string;
  index: number;
  route: "TEAM" | "GUEST";
  tripEnd: string | null;
  visa: BookingVisa | undefined;
  onChanged: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const status = visa?.status ?? "NOT_STARTED";
  const words = VISA_WORDS[status];

  const run = async (name: string, job: () => Promise<unknown>, done: string) => {
    setBusy(name);
    try {
      await job();
      toast.success(done);
      await onChanged();
      setRejecting(false);
      setNote("");
    } catch (e) {
      toast.error(errorMessage(e, "That didn't go through."));
    } finally {
      setBusy(null);
    }
  };
  const open = (kind: "PHOTO" | "VISA") => window.open(documentApi.visaFileUrl(bookingNumber, index, kind), "_blank", "noopener");

  if (visa?.purgedAt) return <p className="text-xs text-stone-500">Visa deleted on schedule, {formatDate(visa.purgedAt)}.</p>;

  return (
    <div className="grid gap-2 rounded-lg bg-stone-50 p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-stone-700">
          Visa
          {visa?.validUntil ? <span className="text-stone-500">, valid until {formatDate(visa.validUntil)}</span> : null}
        </p>
        <Badge tone={words.tone}>{words.text}</Badge>
      </div>
      {status === "REJECTED" && visa?.note ? <p className="text-xs text-stone-600">{visa.note}</p> : null}
      {tripEnd && visa?.validUntil && visa.validUntil < tripEnd ? (
        <p className="text-xs font-medium text-red-700">Ends before the trip&rsquo;s last day, {formatDate(tripEnd)}. Check the visa dates with the guest.</p>
      ) : null}
      {!rejecting ? (
        <div className="flex flex-wrap gap-2">
          {visa?.hasPhoto && (
            <Button size="sm" variant="secondary" onClick={() => open("PHOTO")}>
              Open photo
            </Button>
          )}
          {visa?.hasVisa && (
            <Button size="sm" variant="secondary" onClick={() => open("VISA")}>
              Open visa
            </Button>
          )}
          {route === "TEAM" && status === "SUBMITTED" && (
            <Button size="sm" variant="secondary" loading={busy === "applied"} disabled={busy !== null} onClick={() => run("applied", () => documentApi.visaDecide(bookingNumber, index, { action: "applied" }), "Marked as applied")}>
              Mark applied
            </Button>
          )}
          {route === "TEAM" && (status === "SUBMITTED" || status === "APPLIED" || status === "APPROVED") && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void run("upload", () => documentApi.visaUpload(bookingNumber, index, f, validUntil), "Visa uploaded. The guest can download it now");
                }}
              />
              <Button size="sm" variant="secondary" icon="upload" loading={busy === "upload"} disabled={busy !== null} onClick={() => fileRef.current?.click()}>
                {status === "APPROVED" ? "Replace visa" : "Upload approved visa"}
              </Button>
            </>
          )}
          {route === "GUEST" && status === "SUBMITTED" && (
            <Button size="sm" variant="secondary" icon="check" loading={busy === "approve"} disabled={busy !== null} onClick={() => run("approve", () => documentApi.visaDecide(bookingNumber, index, { action: "approve", validUntil: validUntil || undefined }), "Visa marked as checked")}>
              Looks right
            </Button>
          )}
          {status !== "NOT_STARTED" && status !== "REJECTED" && (
            <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setRejecting(true)}>
              {route === "TEAM" ? "Refused or needs more" : "Send back"}
            </Button>
          )}
        </div>
      ) : (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run("reject", () => documentApi.visaDecide(bookingNumber, index, { action: "reject", note: note.trim() }), "The guest will see what's needed");
          }}
        >
          <Field label="What does the guest need to do?" hint="They see this on their page. No passport or visa numbers here.">
            {(c) => <Input {...c} autoFocus value={note} maxLength={200} placeholder="The photo needs a plain white background" onChange={(e) => setNote(e.target.value)} />}
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="danger" loading={busy === "reject"} disabled={!note.trim()}>
              Tell the guest
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {((route === "TEAM" && status !== "NOT_STARTED") || (route === "GUEST" && status === "SUBMITTED")) && !rejecting && (
        <label className="flex items-center gap-2 text-xs text-stone-600">
          Valid until (from the visa, optional)
          <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="rounded-md border border-stone-200 bg-white px-2 py-1 text-xs text-stone-900" />
        </label>
      )}
      {validUntil && tripEnd && validUntil < tripEnd && !rejecting ? (
        <p className="text-xs text-red-700">That&rsquo;s before the trip ends on {formatDate(tripEnd)}.</p>
      ) : null}
    </div>
  );
}

/** The country's rule, in one line for the team, with the official sites. */
function VisaRuleLine({ visa }: { visa: NonNullable<BookingDocuments["visa"]> }) {
  const who = visa.route === "TEAM" ? "We apply" : visa.route === "GUEST" ? "Guest applies, we check" : "No visa; arrival card only";
  return (
    <div className="grid gap-1 rounded-lg border border-stone-200 p-3 text-[13px]">
      <p className="font-medium text-stone-900">
        {visa.country}: {who}
        {visa.doneBy && visa.route !== "NONE" ? (
          visa.doneBy < new Date().toISOString().slice(0, 10) ? (
            <span className="font-normal text-red-700">, was due {formatDate(visa.doneBy)}</span>
          ) : (
            <span className="font-normal text-stone-600">, done by {formatDate(visa.doneBy)}</span>
          )
        ) : null}
      </p>
      <p className="text-stone-600">{visa.summary}</p>
      <p className="text-xs text-stone-500">
        {visa.official.map((o, i) => (
          <span key={o.url}>
            {i > 0 ? " · " : ""}
            <a href={o.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-stone-900">
              {o.label}
            </a>
          </span>
        ))}
      </p>
    </div>
  );
}

/** Every look at a guest's documents is recorded; this is that record, in words. */
const HISTORY_WORDS = {
  REVEAL: "Showed details of",
  FILE: "Opened the scan of",
  CHECK: "Marked as checked:",
  REJECT: "Sent back:",
  REQUEST: "Emailed the upload link",
  PURGE: "Deleted on schedule:",
  VISA_PHOTO: "Opened the visa photo of",
  VISA_FILE: "Opened the visa of",
  VISA_APPLIED: "Marked visa applied:",
  VISA_APPROVED: "Approved the visa of",
  VISA_REJECTED: "Visa needs action:",
  VISA_UPLOAD: "Uploaded the visa of",
  VISA_PURGE: "Deleted visa on schedule:",
} as const;

function DocumentRow({ doc, position, onChanged, children }: { doc: BookingDocument | undefined; position: number; onChanged: () => Promise<unknown>; children?: React.ReactNode }) {
  const [shown, setShown] = useState<Revealed | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  // A number left on screen hides itself after a minute.
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), 60_000);
    return () => clearTimeout(t);
  }, [shown]);

  const run = async (name: string, job: () => Promise<unknown>, done?: string) => {
    setBusy(name);
    try {
      await job();
      if (done) toast.success(done);
      await onChanged();
      setRejecting(false);
    } catch (e) {
      toast.error(errorMessage(e, "That didn't go through."));
    } finally {
      setBusy(null);
    }
  };

  const live = doc && !doc.purgedAt ? doc : null;
  return (
    <li className="grid gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-[13px]">
          <span className="font-medium text-stone-900">Traveller {position}</span>
          <span className="text-stone-600">
            {" "}
            {live ? `${docLabel(live.docType)} ••••${live.last4}${live.expiresOn ? `, expires ${formatDate(live.expiresOn)}` : ""}` : doc ? `deleted ${formatDate(doc.purgedAt!)}` : ""}
          </span>
        </p>
        {live ? (
          <Badge tone={live.status === "CHECKED" ? "green" : live.status === "REJECTED" ? "red" : "amber"}>
            {live.status === "CHECKED" ? "Checked" : live.status === "REJECTED" ? "Sent back" : "To check"}
          </Badge>
        ) : (
          <Badge>{doc ? "Deleted" : "Missing"}</Badge>
        )}
      </div>
      {live?.bookedName && nameMatchText(live.nameMatch) ? (
        <p className="text-xs text-amber-800">
          Booked as &ldquo;{live.bookedName}&rdquo;. {nameMatchText(live.nameMatch)}
        </p>
      ) : null}
      {live?.note && <p className="text-xs text-stone-600">{live.note}</p>}
      {shown && (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg bg-stone-50 p-3 text-[13px]">
          {[
            ["Name", shown.fullName],
            ["Number", shown.number],
            ["Born", shown.dob && formatDate(shown.dob)],
            ["Nationality", shown.nationality],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-xs text-stone-500">{k}</dt>
                <dd className="break-words font-medium text-stone-900">{v}</dd>
              </div>
            ))}
        </dl>
      )}
      {live && !rejecting && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" loading={busy === "reveal"} onClick={() => (shown ? setShown(null) : run("reveal", async () => setShown(await documentApi.reveal(live.id))))}>
            {shown ? "Hide details" : "Show details"}
          </Button>
          {/* Not a link component: prefetching it would open the file, and log it. */}
          <Button size="sm" variant="secondary" onClick={() => window.open(documentApi.fileUrl(live.id), "_blank", "noopener")}>
            Open scan
          </Button>
          {live.status === "SUBMITTED" && (
            <Button size="sm" variant="secondary" icon="check" loading={busy === "check"} disabled={busy !== null} onClick={() => run("check", () => documentApi.decide(live.id, { action: "check" }), "Marked as checked")}>
              Looks right
            </Button>
          )}
          {live.status !== "REJECTED" && (
            <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setRejecting(true)}>
              Send back
            </Button>
          )}
        </div>
      )}
      {live && rejecting && (
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run("reject", () => documentApi.decide(live.id, { action: "reject", note: note.trim() }), "Sent back");
          }}
        >
          <Field label="What's wrong?" hint="The guest sees this on their upload page. Don't type ID numbers here.">
            {(c) => <Input {...c} autoFocus value={note} maxLength={200} placeholder="The photo is blurred" onChange={(e) => setNote(e.target.value)} />}
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="danger" loading={busy === "reject"} disabled={!note.trim()}>
              Send back
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {children}
    </li>
  );
}

export function BookingDocumentsSection({ bookingNumber }: { bookingNumber: string }) {
  const qc = useQueryClient();
  const key = crmKeys.bookingDocuments(bookingNumber);
  const query = useQuery({ queryKey: key, queryFn: () => documentApi.booking(bookingNumber) });
  const [sending, setSending] = useState(false);
  const intent = useIntentKey();
  const d = query.data;
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: key }), qc.invalidateQueries({ queryKey: ["admin", "documents"] })]);

  const send = async () => {
    setSending(true);
    try {
      await documentApi.request(bookingNumber, intent.keyFor({ bookingNumber }));
      intent.reset();
      toast.success("Upload link sent");
    } catch (e) {
      toast.error(errorMessage(e, "The email didn't go out."));
    } finally {
      await refresh();
      setSending(false);
    }
  };

  // Nothing to say for a trip that needs none and can no longer collect any.
  if (d && !d.open && d.documents.length === 0) return null;

  return (
    <DrawerSection title="Passports and visas">
      {query.isLoading ? (
        <p className="text-[13px] text-stone-500">Checking…</p>
      ) : query.error || !d ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-stone-700">{errorMessage(query.error, "Couldn't load the documents.")}</p>
          <Button size="sm" variant="secondary" loading={query.isFetching} onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="grid gap-3">
          {!d.keyReady && <p className="text-[13px] text-stone-700">PII_KEY isn&rsquo;t set on the server, so documents can&rsquo;t be collected or opened.</p>}
          {d.visa && <VisaRuleLine visa={d.visa} />}
          {d.visa && d.visa.route !== "NONE" && d.visas === null && (
            <p className="text-[13px] text-stone-700">Visas can&rsquo;t be tracked until the visa tables are added to the database (docs/db/2026-12-23-add-visas.sql).</p>
          )}
          {(d.needed || d.documents.length > 0) && (
            <ul className="divide-y divide-stone-100">
              {Array.from({ length: d.travellers }, (_, i) => (
                <DocumentRow key={i} position={i + 1} doc={d.documents.find((x) => x.travellerIndex === i)} onChanged={refresh}>
                  {d.visa && d.visa.route !== "NONE" && d.visas && d.keyReady ? (
                    <VisaRow bookingNumber={bookingNumber} index={i} route={d.visa.route} tripEnd={d.tripEnd ?? null} visa={d.visas.find((v) => v.travellerIndex === i)} onChanged={refresh} />
                  ) : null}
                </DocumentRow>
              ))}
            </ul>
          )}
          {d.open && d.keyReady && (
            <>
              <p className="text-xs text-stone-600">
                {d.lastSentAt ? `Link last emailed ${formatDate(d.lastSentAt)}.` : d.needed ? (d.passport ? "Passports are needed. No email has gone yet." : "No email has gone yet.") : "This trip doesn't ask for ID by itself. Ask if a stay or permit needs it."}{" "}
                {d.window?.state === "done"
                  ? "Everything's in, so their upload page is closed. Send something back to open it again."
                  : d.window?.state === "expired"
                    ? `Their upload page closed on ${formatDate(d.window.closesAt)}. A fresh link opens it for 14 days.`
                    : d.window
                      ? `Their upload page is open until ${formatDate(d.window.closesAt)}.`
                      : null}
              </p>
              <div className="flex flex-wrap gap-2">
                {d.emailReady && d.window?.state !== "done" && (
                  <Button size="sm" variant="secondary" icon="mail" loading={sending} onClick={send}>
                    {d.window?.state === "expired" ? "Send a fresh link" : d.lastSentAt ? "Remind them" : "Ask for documents"}
                  </Button>
                )}
                {d.url && <CopyButton value={d.url} label="Copy their link" what="Upload link" />}
              </div>
            </>
          )}
          {d.history?.length > 0 && (
            <details className="group">
              <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-xs text-stone-600 hover:text-stone-900 [&::-webkit-details-marker]:hidden">
                {d.lastOpened ? `Last opened by ${d.lastOpened.by ?? "the system"}, ${formatDateTime(d.lastOpened.at)}` : "Activity"}
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-stone-400 transition-transform duration-150 group-open:rotate-180" aria-hidden="true">
                  <path d="M5.5 9.25 12 15.75l6.5-6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <ol className="mt-2 grid gap-1 border-l border-stone-200 pl-3 text-xs text-stone-600">
                {d.history.map((h, i) => (
                  <li key={i}>
                    <span className="text-stone-900">{HISTORY_WORDS[h.action]}</span>
                    {h.traveller !== null ? ` traveller ${h.traveller + 1}` : ""}
                    {h.by ? ` · ${h.by}` : ""} · {formatDateTime(h.at)}
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>
      )}
    </DrawerSection>
  );
}

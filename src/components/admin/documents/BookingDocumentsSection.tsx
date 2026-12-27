"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { formatDate, formatDateTime } from "@/lib/admin/ui/format";
import { nameMatchText } from "@/lib/documents/names";
import { useIntentKey } from "@/lib/use-intent-key";
import { DrawerSection } from "@/components/admin/ui/DetailList";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { Field, Input } from "@/components/admin/ui/Field";
import { Menu, type MenuAction } from "@/components/admin/ui/Menu";
import { documentApi, type BookingDocument, type BookingDocuments, type BookingVisa, type Revealed } from "./api";

type Tone = "green" | "red" | "amber" | "neutral";
type Route = "TEAM" | "GUEST";

const today = () => new Date().toISOString().slice(0, 10);

function passportWords(doc: BookingDocument | undefined): { text: string; tone: Tone } {
  if (!doc) return { text: "Missing", tone: "neutral" };
  if (doc.purgedAt) return { text: "Deleted", tone: "neutral" };
  if (doc.status === "CHECKED") return { text: "Checked", tone: "green" };
  if (doc.status === "REJECTED") return { text: "Sent back", tone: "red" };
  return { text: "To check", tone: "amber" };
}

function visaWords(visa: BookingVisa | undefined, route: Route): { text: string; tone: Tone } {
  switch (visa?.status ?? "NOT_STARTED") {
    case "NOT_STARTED":
      return { text: route === "TEAM" ? "No photo yet" : "Not sent", tone: "neutral" };
    case "SUBMITTED":
      return { text: route === "TEAM" ? "Apply now" : "To check", tone: "amber" };
    case "APPLIED":
      return { text: "Applied", tone: "amber" };
    case "APPROVED":
      return { text: route === "TEAM" ? "Approved" : "Checked", tone: "green" };
    default:
      return { text: "Needs action", tone: "red" };
  }
}

/** What the row's value says, beside its label. */
function passportLine(doc: BookingDocument | undefined) {
  if (!doc) return "Not sent yet";
  if (doc.purgedAt) return `Deleted on schedule, ${formatDate(doc.purgedAt)}`;
  return `${doc.docType === "PASSPORT" ? "" : "ID "}••••${doc.last4}${doc.expiresOn ? ` · expires ${formatDate(doc.expiresOn)}` : ""}`;
}
function visaLine(visa: BookingVisa | undefined, route: Route) {
  if (!visa || visa.status === "NOT_STARTED") return route === "TEAM" ? "Waiting for their photo" : "They apply, then send it here";
  if (visa.purgedAt) return `Deleted on schedule, ${formatDate(visa.purgedAt)}`;
  if (visa.validUntil) return `Valid until ${formatDate(visa.validUntil)}`;
  if (visa.status === "SUBMITTED") return route === "TEAM" ? "Photo in" : "Their e-visa is in";
  if (visa.status === "APPLIED") return "Waiting for approval";
  return "";
}

type Step = { key: "check" | "applied" | "upload" | "approve"; label: string; icon: "check" | "upload" | "send" };

/** The one thing the team should do next for this traveller, if anything. */
function nextStep(doc: BookingDocument | undefined, visa: BookingVisa | undefined, route: Route | null): Step | null {
  if (doc && !doc.purgedAt && doc.status === "SUBMITTED") return { key: "check", label: "Passport looks right", icon: "check" };
  if (!route || !visa || visa.purgedAt) return null;
  if (route === "TEAM" && visa.status === "SUBMITTED") return { key: "applied", label: "Mark visa applied", icon: "send" };
  if (route === "TEAM" && visa.status === "APPLIED") return { key: "upload", label: "Upload approved visa", icon: "upload" };
  if (route === "GUEST" && visa.status === "SUBMITTED") return { key: "approve", label: "Visa looks right", icon: "check" };
  return null;
}

/** One traveller: a passport line, a visa line where one is needed, and the single next step. Every open and change is logged. */
function TravellerRow({
  bookingNumber,
  position,
  doc,
  visa,
  route,
  tripEnd,
  onChanged,
}: {
  bookingNumber: string;
  position: number;
  doc: BookingDocument | undefined;
  visa: BookingVisa | undefined;
  route: Route | null;
  tripEnd: string | null;
  onChanged: () => Promise<unknown>;
}) {
  const index = position - 1;
  const [shown, setShown] = useState<Revealed | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // At most one small form open at a time.
  const [form, setForm] = useState<null | "rejectDoc" | "rejectVisa" | "upload" | "approve">(null);
  const [note, setNote] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // A number left on screen hides itself after a minute.
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), 60_000);
    return () => clearTimeout(t);
  }, [shown]);

  const live = doc && !doc.purgedAt ? doc : null;
  const liveVisa = visa && !visa.purgedAt ? visa : undefined;

  const run = async (name: string, job: () => Promise<unknown>, done?: string) => {
    if (busy) return;
    setBusy(name);
    try {
      await job();
      if (done) toast.success(done);
      await onChanged();
      setForm(null);
      setNote("");
      setValidUntil("");
    } catch (e) {
      toastError(FAILED_TITLE[name] ?? "That didn't go through", e, {
        state: name === "reveal" ? undefined : "Nothing changed for the guest.",
      });
    } finally {
      setBusy(null);
    }
  };
  const openVisa = (kind: "PHOTO" | "VISA") => window.open(documentApi.visaFileUrl(bookingNumber, index, kind), "_blank", "noopener");

  const step = nextStep(doc, liveVisa, route);
  const doStep = () => {
    if (!step) return;
    if (step.key === "check" && live) void run("step", () => documentApi.decide(live.id, { action: "check" }), "Passport marked as checked");
    else if (step.key === "applied") void run("step", () => documentApi.visaDecide(bookingNumber, index, { action: "applied" }), "Marked as applied");
    else if (step.key === "upload" || step.key === "approve") setForm(step.key);
  };

  const actions: MenuAction[] = [];
  if (live) {
    actions.push({
      key: "reveal",
      label: shown ? "Hide passport details" : "Show passport details",
      icon: shown ? "eyeOff" : "eye",
      onSelect: () => (shown ? setShown(null) : void run("reveal", async () => setShown(await documentApi.reveal(live.id)))),
    });
    // Not a link: prefetching it would open the file, and log it.
    actions.push({ key: "scan", label: "Open passport scan", icon: "external", onSelect: () => window.open(documentApi.fileUrl(live.id), "_blank", "noopener") });
  }
  if (route && liveVisa?.hasPhoto) actions.push({ key: "photo", label: "Open visa photo", icon: "external", onSelect: () => openVisa("PHOTO") });
  if (route && liveVisa?.hasVisa) actions.push({ key: "visa", label: "Open visa", icon: "external", onSelect: () => openVisa("VISA") });
  if (route === "TEAM" && liveVisa && (liveVisa.status === "SUBMITTED" || liveVisa.status === "APPROVED"))
    actions.push({ key: "upload", label: liveVisa.status === "APPROVED" ? "Replace the visa" : "Upload approved visa", icon: "upload", onSelect: () => setForm("upload") });
  if (live && live.status !== "REJECTED") actions.push({ key: "rejectDoc", label: "Send passport back", icon: "refresh", tone: "danger", onSelect: () => setForm("rejectDoc") });
  if (route && liveVisa && liveVisa.status !== "NOT_STARTED" && liveVisa.status !== "REJECTED")
    actions.push({ key: "rejectVisa", label: route === "TEAM" ? "Visa refused or needs more" : "Send visa back", icon: "refresh", tone: "danger", onSelect: () => setForm("rejectVisa") });

  const pw = passportWords(doc);
  const vw = route ? visaWords(liveVisa, route) : null;
  const nameNote = live?.bookedName ? nameMatchText(live.nameMatch) : null;
  const visaEndsEarly = !!(tripEnd && liveVisa?.validUntil && liveVisa.validUntil < tripEnd);
  const typedEndsEarly = !!(tripEnd && validUntil && validUntil < tripEnd);
  const indent = "pl-[4.25rem]";

  return (
    <li className="grid gap-2.5 py-3.5 first:pt-0 last:pb-0">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <p className="min-w-0 truncate text-[13px]">
          <span className="font-semibold text-stone-900">Traveller {position}</span>
          {doc?.bookedName ? <span className="text-stone-500"> · {doc.bookedName}</span> : null}
        </p>
        {actions.length > 0 && <Menu label={`More for traveller ${position}`} actions={actions} size="sm" />}
      </div>

      <div className="grid gap-1.5 text-[13px]">
        <div className="flex items-center gap-3">
          <span className="w-14 shrink-0 text-xs text-stone-500">Passport</span>
          <span className="min-w-0 flex-1 truncate tabular-nums text-stone-800">{passportLine(doc)}</span>
          <Badge tone={pw.tone}>{pw.text}</Badge>
        </div>
        {live?.status === "REJECTED" && live.note ? <p className={`${indent} text-xs text-stone-600`}>Told them: {live.note}</p> : null}
        {nameNote ? (
          <p className={`${indent} text-xs leading-relaxed text-amber-800`}>
            Booked as &ldquo;{live!.bookedName}&rdquo;. {nameNote}
          </p>
        ) : null}
        {route && vw ? (
          <>
            <div className="flex items-center gap-3">
              <span className="w-14 shrink-0 text-xs text-stone-500">Visa</span>
              <span className="min-w-0 flex-1 truncate text-stone-800">{visaLine(visa, route)}</span>
              <Badge tone={vw.tone}>{vw.text}</Badge>
            </div>
            {liveVisa?.status === "REJECTED" && liveVisa.note ? <p className={`${indent} text-xs text-stone-600`}>Told them: {liveVisa.note}</p> : null}
            {visaEndsEarly ? (
              <p className={`${indent} text-xs font-medium leading-relaxed text-red-700`}>Ends before the trip&rsquo;s last day, {formatDate(tripEnd!)}. Check the dates with the guest.</p>
            ) : null}
          </>
        ) : null}
      </div>

      {shown && (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-stone-50 p-3 text-[13px]">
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

      {route === "TEAM" && (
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
      )}

      {form === "rejectDoc" || form === "rejectVisa" ? (
        <form
          className="grid gap-2 rounded-lg bg-stone-50 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            const n = note.trim();
            if (form === "rejectDoc" && live) void run("reject", () => documentApi.decide(live.id, { action: "reject", note: n }), "Sent back. The guest gets an email");
            else void run("reject", () => documentApi.visaDecide(bookingNumber, index, { action: "reject", note: n }), "The guest will see what's needed");
          }}
        >
          <Field
            label={form === "rejectDoc" ? "What's wrong with the passport?" : "What does the guest need to do?"}
            hint="They see this on their page and by email. No passport or visa numbers here."
          >
            {(c) => (
              <Input
                {...c}
                autoFocus
                value={note}
                maxLength={200}
                placeholder={form === "rejectDoc" ? "The photo is blurred" : "The photo needs a plain white background"}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </Field>
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="danger" loading={busy === "reject"} disabled={!note.trim()}>
              Tell the guest
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setForm(null)} disabled={busy === "reject"}>
              Cancel
            </Button>
          </div>
        </form>
      ) : form === "upload" || form === "approve" ? (
        <div className="grid gap-2 rounded-lg bg-stone-50 p-3">
          <label className="grid gap-1 text-xs text-stone-600">
            Valid until, from the visa (optional)
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="h-9 w-full max-w-[12rem] rounded-lg border border-stone-200 bg-white px-2.5 text-[13px] text-stone-900"
            />
          </label>
          {typedEndsEarly ? <p className="text-xs text-red-700">That&rsquo;s before the trip ends on {formatDate(tripEnd!)}.</p> : null}
          <div className="flex gap-2">
            {form === "upload" ? (
              <Button size="sm" variant="primary" icon="upload" loading={busy === "upload"} onClick={() => fileRef.current?.click()}>
                Choose the visa file
              </Button>
            ) : (
              <Button
                size="sm"
                variant="primary"
                icon="check"
                loading={busy === "approve"}
                onClick={() => void run("approve", () => documentApi.visaDecide(bookingNumber, index, { action: "approve", validUntil: validUntil || undefined }), "Visa marked as checked")}
              >
                Mark as checked
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setForm(null)} disabled={busy !== null}>
              Cancel
            </Button>
          </div>
        </div>
      ) : step ? (
        <div>
          <Button size="sm" variant="secondary" icon={step.icon} loading={busy === "step"} disabled={busy !== null} onClick={doStep}>
            {step.label}
          </Button>
        </div>
      ) : null}
    </li>
  );
}

/** The country's rule in two quiet lines, with the official sites. */
function VisaRuleLine({ visa }: { visa: NonNullable<BookingDocuments["visa"]> }) {
  const who = visa.route === "TEAM" ? "We apply for the visa" : visa.route === "GUEST" ? "They apply, we check" : "No visa, arrival card only";
  const late = !!visa.doneBy && visa.route !== "NONE" && visa.doneBy < today();
  return (
    <div className="grid gap-0.5">
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <p className="min-w-0 font-medium text-stone-900">
          {visa.country} <span className="font-normal text-stone-500">· {who}</span>
        </p>
        {visa.doneBy && visa.route !== "NONE" ? (
          <p className={`shrink-0 text-xs ${late ? "font-medium text-red-700" : "text-stone-500"}`}>
            {late ? "Was due" : "Due"} {formatDate(visa.doneBy)}
          </p>
        ) : null}
      </div>
      <p className="text-xs leading-relaxed text-stone-500">
        {visa.summary}{" "}
        {visa.official.map((o, i) => (
          <span key={o.url}>
            {i > 0 ? " · " : ""}
            <a href={o.url} target="_blank" rel="noopener noreferrer" className="text-stone-700 underline decoration-stone-300 underline-offset-2 hover:text-stone-900">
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

/** One sentence on the guest's upload page: open until when, closed, or never sent. */
function pageLine(d: BookingDocuments): string {
  const w = d.window;
  if (w?.state === "done") return "Everything's in, so their upload page is closed. Sending something back opens it again.";
  if (w?.state === "expired") return `Their upload page closed on ${formatDate(w.closesAt)}. A fresh link opens it for 14 days.`;
  if (!d.needed) return "This trip doesn't ask for ID by itself. Ask if a stay or permit needs it.";
  const sent = d.lastSentAt ? `Link emailed ${formatDate(d.lastSentAt)}.` : "No link emailed yet.";
  return w ? `${sent} Their page is open until ${formatDate(w.closesAt)}.` : sent;
}

const FAILED_TITLE: Record<string, string> = {
  step: "Couldn't update this traveller's documents",
  reveal: "Couldn't show the passport details",
  upload: "The visa didn't upload",
  reject: "Couldn't send it back to the guest",
  approve: "Couldn't mark the visa as checked",
};

export function BookingDocumentsSection({ bookingNumber }: { bookingNumber: string }) {
  const qc = useQueryClient();
  const key = crmKeys.bookingDocuments(bookingNumber);
  const query = useQuery({ queryKey: key, queryFn: () => documentApi.booking(bookingNumber) });
  const [sending, setSending] = useState(false);
  const intent = useIntentKey();
  const d = query.data;
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: key }), qc.invalidateQueries({ queryKey: ["admin", "documents"] })]);

  const send = async () => {
    if (sending) return;
    setSending(true);
    try {
      await documentApi.request(bookingNumber, intent.keyFor({ bookingNumber }));
      intent.reset();
      toast.success("Upload link sent");
    } catch (e) {
      toastError("The upload link email didn't go out", e);
    } finally {
      await refresh();
      setSending(false);
    }
  };

  // Nothing to say for a trip that needs none and can no longer collect any.
  if (d && !d.open && d.documents.length === 0) return null;

  const route: Route | null = d?.visa && d.visa.route !== "NONE" && d.visas && d.keyReady ? d.visa.route : null;
  const listed = !!d && (d.needed || d.documents.length > 0);
  const docsIn = d ? d.documents.filter((x) => !x.purgedAt && x.status !== "REJECTED").length : 0;

  return (
    // The row menus open below their button, so the section mustn't clip them.
    <DrawerSection
      title="Passports and visas"
      className="!overflow-visible"
      action={listed ? <span className="text-xs tabular-nums text-stone-500">{docsIn} of {d!.travellers} passports in</span> : undefined}
    >
      {query.isLoading ? (
        <p className="text-[13px] text-stone-500">Checking…</p>
      ) : !d ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-stone-700">{errorMessage(query.error, "Couldn't load the documents.")}</p>
          <Button size="sm" variant="secondary" loading={query.isFetching} onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {!d.keyReady && <p className="text-[13px] text-stone-700">PII_KEY isn&rsquo;t set on the server, so documents can&rsquo;t be collected or opened.</p>}
          {d.visa && <VisaRuleLine visa={d.visa} />}
          {d.visa && d.visa.route !== "NONE" && d.visas === null && (
            <p className="text-[13px] text-stone-700">Visas can&rsquo;t be tracked until the visa tables are added to the database (docs/db/2026-12-23-add-visas.sql).</p>
          )}
          {listed && (
            <ul className="divide-y divide-stone-100 border-t border-stone-100 pt-3.5">
              {Array.from({ length: d.travellers }, (_, i) => (
                <TravellerRow
                  key={i}
                  bookingNumber={bookingNumber}
                  position={i + 1}
                  doc={d.documents.find((x) => x.travellerIndex === i)}
                  visa={d.visas?.find((v) => v.travellerIndex === i)}
                  route={route}
                  tripEnd={d.tripEnd ?? null}
                  onChanged={refresh}
                />
              ))}
            </ul>
          )}
          {d.open && d.keyReady && (
            <div className="grid gap-2.5 border-t border-stone-100 pt-3.5">
              <p className="text-xs leading-relaxed text-stone-600">{pageLine(d)}</p>
              {d.window?.state !== "done" && (d.emailReady || d.url) ? (
                <div className="flex flex-wrap gap-2">
                  {d.emailReady && (
                    <Button size="sm" variant="secondary" icon="mail" loading={sending} onClick={send}>
                      {d.window?.state === "expired" ? "Send a fresh link" : d.lastSentAt ? "Remind them" : "Email the upload link"}
                    </Button>
                  )}
                  {d.url && d.window?.state !== "expired" && <CopyButton value={d.url} label="Copy their link" what="Upload link" />}
                </div>
              ) : null}
            </div>
          )}
          {d.history?.length > 0 && (
            <details className="group border-t border-stone-100 pt-3">
              <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-xs text-stone-500 hover:text-stone-900 [&::-webkit-details-marker]:hidden">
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

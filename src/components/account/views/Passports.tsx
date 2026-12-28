"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { PassportArt, PassportPage, type PageField, type PageValues } from "@/components/passports/PassportPage";
import { Doubt } from "@/components/passports/scan/Doubt";
import { PagePhoto } from "@/components/passports/scan/PagePhoto";
import { ScanEntry } from "@/components/passports/scan/ScanEntry";
import { plainNationality } from "@passport/core/countries";
import type { Field } from "@passport/core/types";
import type { Scan } from "@/lib/passport-scan/page-reader";
import { api, ApiError, guestMessage } from "@/lib/client-api";
import { useSession } from "@/lib/scout-session";
import { useIntentKey } from "@/lib/use-intent-key";
import { checkPassport, NATIONALITIES, SEXES, type PassportField, type PassportStatus, type PassportView } from "@/lib/passports/rules";
import { Badge, copy, formatDate, LoadError, Loading, PageTitle } from "../ui";

type Row = { id: string; fullName: string; relationship: string | null; isLead: boolean; passport: PassportView | null; unreadable: boolean };

const KEY = ["customer", "passports"] as const;
const todayInIndia = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

const STATUS: Record<PassportStatus, { tone: "ok" | "warn" | "off"; text: string }> = {
  VALID: { tone: "ok", text: "Valid" },
  RENEW_SOON: { tone: "warn", text: "Renew soon" },
  EXPIRED: { tone: "off", text: "Expired" },
};

function usePassports() {
  const { me } = useSession();
  return useQuery({
    queryKey: KEY,
    queryFn: () => api<{ travellers: Row[] }>("/api/user/passports"),
    enabled: !!me,
    select: (d) => d.travellers,
    retry: (count, e) => !(e instanceof ApiError && e.code === "NOT_READY") && count < 2,
  });
}

export function Passports() {
  const { data: rows, isPending, isError, error, isFetching, refetch } = usePassports();
  const [editing, setEditing] = useState<Row | null>(null);
  const [revealing, setRevealing] = useState<Row | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const notReady = error instanceof ApiError && error.code === "NOT_READY";

  return (
    <>
      <PageTitle title="Passports" intro="Save a passport once and we fill it in when a trip abroad needs it. Only you can see the full number." />

      {isPending ? (
        <Loading />
      ) : notReady ? (
        <Intro art title="Saved passports aren't open yet" text="We're finishing the last safety checks. Your trips can still collect passports from the link we email you." />
      ) : isError ? (
        <LoadError what="your passports" error={error} retrying={isFetching} onRetry={() => void refetch()} />
      ) : rows.length === 0 ? (
        <StartWithYours onReady={setEditing} />
      ) : (
        <div className="grid max-w-2xl gap-6">
          <ul className="divide-y divide-paper-line rounded-3xl border border-paper-line bg-paper-0">
            {rows.map((r) => (
              <PassportRow key={r.id} row={r} onEdit={() => setEditing(r)} onReveal={() => setRevealing(r)} onDelete={() => setDeleting(r)} />
            ))}
          </ul>
          <p className="text-sm text-ink-muted">
            Travelling with someone?{" "}
            <Link href="/account/travellers/" className="font-semibold text-ink underline underline-offset-4">
              Add them to Travellers
            </Link>{" "}
            and their passport shows up here.
          </p>
          <HowWeKeepIt />
        </div>
      )}

      <PassportEditor row={editing} onClose={() => setEditing(null)} />
      <RevealNumber row={revealing} onClose={() => setRevealing(null)} />
      <DeletePassport row={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

/**
 * No travellers yet: rather than sending them off to another page, add the
 * account holder as a traveller (from their profile name) and open the form.
 */
function StartWithYours({ onReady }: { onReady: (row: Row) => void }) {
  const { me } = useSession();
  const qc = useQueryClient();
  const intent = useIntentKey();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = me?.name?.trim() ?? "";

  const start = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const body = { fullName: name, relationship: "SELF", isLead: true };
      const res = await api<{ traveller: { id: string; fullName: string } }>("/api/user/travellers", { body, idempotencyKey: intent.keyFor(body) });
      intent.reset();
      await qc.invalidateQueries({ queryKey: ["customer", "travellers"] });
      await qc.invalidateQueries({ queryKey: KEY });
      onReady({ id: res.traveller.id, fullName: res.traveller.fullName, relationship: "SELF", isLead: true, passport: null, unreadable: false });
    } catch (err) {
      setProblem(guestMessage(err, "That didn't work. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Intro art title="Start with your own passport" text="Save it once and trips abroad fill it in for you. You can add the people you travel with after.">
      {name.length >= 2 ? (
        <button type="button" onClick={start} disabled={busy} aria-busy={busy} className="btn btn-crimson min-w-48">
          {busy ? <Spinner size={14} className="text-ivory" /> : null}
          {busy ? "Getting it ready" : "Add my passport"}
        </button>
      ) : (
        <Link href="/account/profile/" className="btn btn-crimson">
          Add your name first
        </Link>
      )}
      <Link href="/account/travellers/" className="btn btn-ghost-paper">
        Add someone else
      </Link>
      {problem && (
        <p role="alert" className="basis-full text-sm text-crimson">
          {problem}
        </p>
      )}
    </Intro>
  );
}

function Intro({ art, title, text, children }: { art?: boolean; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="flex max-w-2xl flex-col items-center rounded-3xl border border-paper-line bg-paper-0 px-6 py-10 text-center">
      {art && <PassportArt className="h-28 w-auto" />}
      <h2 className="mt-4 text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-ink-muted">{text}</p>
      {children ? <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div> : null}
    </div>
  );
}

function PassportRow({ row, onEdit, onReveal, onDelete }: { row: Row; onEdit: () => void; onReveal: () => void; onDelete: () => void }) {
  const p = row.passport;
  const status = p ? STATUS[p.status] : null;
  const action = "min-h-11 cursor-pointer rounded-full px-1 text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";
  return (
    <li className="grid gap-3 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-4 sm:p-5">
      <div className="flex min-w-0 items-center gap-4 sm:contents">
        <MiniCover saved={!!p} />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold text-ink">{row.fullName}</span>
            {status && <Badge tone={status.tone}>{status.text}</Badge>}
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">
            {row.unreadable
              ? "Saved with an older key. Add it again to use it."
              : p
                ? `Ending ${p.last4} · expires ${formatDate(p.expiresOn)}`
                : "No passport saved"}
          </p>
          {p?.status === "RENEW_SOON" && <p className="mt-1 text-sm text-warn-paper">Most countries want 6 months left when you arrive.</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-[3.75rem] sm:pl-0">
        {p ? (
          <>
            <button type="button" onClick={onReveal} className={`${action} text-ink`}>
              Show number
            </button>
            <button type="button" onClick={onEdit} className={`${action} text-ink`}>
              Edit
            </button>
            <button type="button" onClick={onDelete} className={`${action} text-crimson`}>
              Delete
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onEdit} className="btn btn-ghost-paper">
              Add passport
            </button>
            {row.unreadable && (
              <button type="button" onClick={onDelete} className={`${action} text-crimson`}>
                Delete
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}

/** A small passport cover: solid when one is saved, outlined when not. */
function MiniCover({ saved }: { saved: boolean }) {
  return (
    <svg viewBox="0 0 44 56" className="h-14 w-11 shrink-0" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="42" height="54" rx="7" className={saved ? "fill-ink" : "fill-paper-50 stroke-paper-line"} strokeWidth="2" strokeDasharray={saved ? undefined : "4 3"} />
      <g fill="none" strokeWidth="1.6" className={saved ? "stroke-paper-0" : "stroke-ink-muted"} opacity={saved ? 0.9 : 0.6}>
        <circle cx="22" cy="24" r="9" />
        <path d="M13 24h18M22 15c-3.5 2.6-3.5 15.4 0 18c3.5-2.6 3.5-15.4 0-18Z" />
        <path d="M15 44h14" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function HowWeKeepIt() {
  return (
    <details className="group rounded-3xl border border-paper-line bg-paper-0 p-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
        How we look after your passport
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true">
          <path d="M5.5 9.25 12 15.75l6.5-6.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <ul className="mt-3 grid gap-3 text-sm text-ink-soft">
        <li><strong className="text-ink">Encrypted.</strong> Every detail is locked with a key kept apart from the database, so a copy of the database alone shows nothing.</li>
        <li><strong className="text-ink">Yours alone.</strong> Our team can&rsquo;t open saved passports. They see a passport only when you send it for a booking, and each time they open one it&rsquo;s recorded.</li>
        <li><strong className="text-ink">Used for one thing.</strong> Filling in the documents your trips need: airline, hotel and visa forms. Never for marketing.</li>
        <li><strong className="text-ink">Deleted on time.</strong> When you delete it, when it expires, or after a year without a trip that uses it. Documents sent for a trip are deleted 30 days after you&rsquo;re back.</li>
      </ul>
      <p className="mt-3 text-sm text-ink-muted">
        More in our <Link href="/privacy/" className="font-semibold text-ink underline underline-offset-4">privacy notice</Link>.
      </p>
    </details>
  );
}

/* ─────────────────────────── Add or edit ─────────────────────────── */

const EMPTY: PageValues = { surname: "", givenNames: "", number: "", nationality: "Indian", sex: "", dob: "", placeOfBirth: "", placeOfIssue: "", issuedOn: "", expiresOn: "" };

/** What a scan read, in the form's own words. Places of birth and issue aren't in the code lines, so those stay as they were. */
function fromScan({ draft }: Scan, now: PageValues): PageValues {
  const d = draft.details;
  return { ...now, surname: d.surname, givenNames: d.givenNames, number: d.number, nationality: plainNationality(d.nationality), sex: draft.missing.includes("sex") ? "" : d.sex, dob: d.dob, issuedOn: d.issuedOn, expiresOn: d.expiresOn };
}
const SCANNED: Field[] = ["number", "surname", "givenNames", "nationality", "sex", "dob", "issuedOn", "expiresOn"];
const isScanned = (f: PageField | null): f is Field => !!f && (SCANNED as string[]).includes(f);

function fromRow(row: Row): PageValues {
  const p = row.passport;
  if (p) {
    const { last4: _l, status: _s, lastUsedAt: _u, updatedAt: _d, ...rest } = p;
    return { ...EMPTY, ...rest, number: "" };
  }
  // A first guess from the traveller's name: the last word is usually the surname.
  const words = row.fullName.trim().toUpperCase().split(/\s+/);
  return { ...EMPTY, givenNames: words.length > 1 ? words.slice(0, -1).join(" ") : words[0] ?? "", surname: words.length > 1 ? words[words.length - 1] : "" };
}

function PassportEditor({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [values, setValues] = useState<PageValues>(EMPTY);
  const [consent, setConsent] = useState(false);
  const [active, setActive] = useState<PageField | null>(null);
  const [problem, setProblem] = useState<{ field: PassportField | "form"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState<Scan | null>(null);
  /** Scanned details the passport can't prove by itself, still waiting for the guest's yes. */
  const [doubts, setDoubts] = useState<Field[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const saved = row?.passport ?? null;

  // Start fresh each time it opens for a traveller (adjusting state during render, not in an effect).
  const [openedFor, setOpenedFor] = useState<Row | null>(null);
  // Keeps the name and title steady while the sheet animates closed.
  const [last, setLast] = useState<Row | null>(null);
  if (row !== openedFor) {
    setOpenedFor(row);
    if (row) setLast(row);
    if (row) {
      setValues(fromRow(row));
      setConsent(false);
      setActive(null);
      setProblem(null);
      setScan(null);
      setDoubts([]);
    }
  }

  const settle = (field: string) => setDoubts((all) => all.filter((f) => f !== field));
  const set = (field: keyof PageValues, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    settle(field);
    if (problem) setProblem(null);
  };
  const takeScan = (result: Scan) => {
    setScan(result);
    setValues((now) => fromScan(result, now));
    setDoubts(SCANNED.filter((f) => result.draft.confirm.includes(f) || result.draft.missing.includes(f)));
    setProblem(null);
    setActive(null);
  };

  const fail = (field: PassportField | "form", message: string) => {
    setProblem({ field, message });
    if (field !== "form") {
      const el = formRef.current?.querySelector<HTMLElement>(`[name="${field}"]`);
      el?.focus({ preventScroll: true });
      // Bring the message under the field into view too, not just the field.
      requestAnimationFrame(() => (document.getElementById(`pp-${field}-error`) ?? el)?.scrollIntoView({ block: "center", behavior: "smooth" }));
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !row) return;
    if (doubts.length) {
      const ask = document.getElementById(`pp-${doubts[0]}-check`);
      ask?.scrollIntoView({ block: "center", behavior: "smooth" });
      return ask?.focus({ preventScroll: true });
    }
    // The server checks again; this only shows mistakes sooner.
    const checked = checkPassport({ ...values, consent }, { today: todayInIndia(), keepNumber: !!saved });
    if (!checked.ok) return fail(checked.field, checked.message);
    setBusy(true);
    try {
      await api(`/api/user/passports/${row.id}`, { method: "PUT", body: { ...values, consent } });
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success(`${row.fullName}’s passport ${saved ? "updated" : "saved"}`);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code?.startsWith("FIELD_")) fail(err.code.slice(6) as PassportField, err.message);
      else fail("form", guestMessage(err, "We couldn't save it. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const doubtFor = (field: PageField) =>
    isScanned(field) && doubts.includes(field) ? <Doubt id={`pp-${field}-check`} field={field} value={values[field]} onYes={() => settle(field)} onLook={() => setActive(field)} /> : null;

  const errorFor = (field: PassportField | "form") =>
    problem?.field === field ? (
      <p id={`pp-${field}-error`} role="alert" className="t-body-sm text-crimson">
        {problem.message}
      </p>
    ) : null;

  const fieldProps = (field: PageField) => ({
    id: `pp-${field}`,
    name: field,
    value: values[field],
    onFocus: () => setActive(field),
    onBlur: () => setActive((a) => (a === field ? null : a)),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(field, e.target.value),
    "aria-invalid": problem?.field === field || undefined,
    "aria-describedby": problem?.field === field ? `pp-${field}-error` : undefined,
  });

  const text = (field: PageField, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => (
    <div className={`field ${wide ? "sm:col-span-2" : ""}`}>
      <label htmlFor={`pp-${field}`}>{label}</label>
      <input {...fieldProps(field)} autoComplete="off" spellCheck={false} {...extra} />
      {errorFor(field) ?? doubtFor(field)}
    </div>
  );

  return (
    <Modal
      isOpen={row !== null}
      onClose={onClose}
      size="lg"
      labelledBy="passport-title"
      busy={busy}
      closeOnBackdrop={false}
      header={
        <div>
          <h2 id="passport-title" className="t-title text-ink">
            {(row ?? last)?.passport ? `Edit ${(row ?? last)?.fullName}'s passport` : `Add ${(row ?? last)?.fullName ?? ""}'s passport`}
          </h2>
          <p className="mt-0.5 text-sm text-ink-muted">{scan ? "Check every line against your photo. Tap a line to see it up close." : "Scan the photo page, or copy each line as it’s printed."}</p>
        </div>
      }
      footer={
        <ModalFooter>
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost-paper">
            Cancel
          </button>
          <button type="submit" form="passport-form" disabled={busy} aria-busy={busy} className="btn btn-crimson min-w-52">
            {busy ? <Spinner size={14} className="text-ivory" /> : null}
            {busy ? "Saving securely" : scan ? "It matches, save it" : "Save passport"}
          </button>
        </ModalFooter>
      }
    >
      <div className="grid gap-6">
        {scan ? (
          // Stays in view while the form scrolls under it, so every line can be compared.
          <div className="sticky -top-5 z-10 -mx-5 -mt-5 bg-paper-0 px-5 pb-3 pt-5 sm:-top-6 sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6">
            <PagePhoto page={scan.page} spots={scan.spots} field={isScanned(active) ? active : (doubts[0] ?? null)} />
          </div>
        ) : (
          <div className="rounded-2xl bg-paper-50 p-3 sm:p-4">
            <PassportPage values={values} active={active} maskedNumber={saved ? `••••${saved.last4}` : undefined} />
          </div>
        )}
        <ScanEntry traveller={(row ?? last)?.fullName.trim().split(/\s+/)[0]} promise="The picture never leaves this device." done={!!scan} onScan={takeScan} />

        <form id="passport-form" ref={formRef} onSubmit={submit} noValidate className="grid items-start gap-5 sm:grid-cols-2">
          {text(
            "number",
            "Passport number",
            {
              autoCapitalize: "characters",
              maxLength: 12,
              placeholder: saved ? `Saved, ends ${saved.last4}. Leave empty to keep it` : "K1234567",
            },
            true,
          )}
          {text("surname", "Surname", { autoCapitalize: "characters", maxLength: 60 })}
          {text("givenNames", "Given name(s)", { autoCapitalize: "characters", maxLength: 60 })}
          <div className="field">
            <label htmlFor="pp-nationality">Nationality</label>
            <input {...fieldProps("nationality")} list="pp-nationalities" autoComplete="off" maxLength={40} />
            <datalist id="pp-nationalities">
              {NATIONALITIES.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            {errorFor("nationality") ?? doubtFor("nationality")}
          </div>
          <div className="field">
            <label htmlFor="pp-sex">Sex</label>
            <select {...fieldProps("sex")}>
              <option value="">Choose</option>
              {SEXES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            {errorFor("sex") ?? doubtFor("sex")}
          </div>
          {text("dob", "Date of birth", { type: "date" })}
          {text("placeOfBirth", "Place of birth (optional)", { autoCapitalize: "characters", maxLength: 60 })}
          {text("placeOfIssue", "Place of issue (optional)", { autoCapitalize: "characters", maxLength: 60 })}
          {text("issuedOn", "Date of issue", { type: "date" })}
          {text("expiresOn", "Date of expiry", { type: "date" })}

          <div className="grid gap-2 sm:col-span-2">
            <label className="check text-ink-soft">
              <input type="checkbox" name="consent" checked={consent} onChange={(e) => { setConsent(e.target.checked); if (problem) setProblem(null); }} />
              <span>
                Save this passport to my account so One X Destiny can fill in documents for trips I book. It&rsquo;s encrypted, I can delete it any time, and it&rsquo;s deleted when it expires or after a year unused.
                {" "}For someone under 18, I&rsquo;m their parent or guardian.
              </span>
            </label>
            {errorFor("consent")}
          </div>
          {problem?.field === "form" && <div className="sm:col-span-2">{errorFor("form")}</div>}
        </form>
      </div>
    </Modal>
  );
}

/* ─────────────────────────── Show the number ─────────────────────────── */

const SHOW_FOR = 30;

function RevealNumber({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const { me } = useSession();
  const email = me?.email ?? "";
  const [token, setToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [number, setNumber] = useState<string | null>(null);
  const [left, setLeft] = useState(SHOW_FOR);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const [openedFor, setOpenedFor] = useState<Row | null>(null);
  // Keeps the name and title steady while the sheet animates closed.
  const [last, setLast] = useState<Row | null>(null);
  if (row !== openedFor) {
    setOpenedFor(row);
    if (row) setLast(row);
    if (row) {
      setToken(null);
      setCode("");
      setNumber(null);
      setProblem(null);
      setLeft(SHOW_FOR);
    }
  }

  // The number hides itself, so it isn't left on a screen someone else can see.
  useEffect(() => {
    if (!number) return;
    if (left <= 0) {
      onClose();
      return;
    }
    const t = window.setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [number, left, onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !row) return;
    setBusy(true);
    setProblem(null);
    try {
      if (!token) {
        const sent = await api<{ challengeToken: string }>("/api/auth/otp/send", { body: { email, purpose: "account" }, timeoutMs: 30_000 });
        setToken(sent.challengeToken);
        return;
      }
      if (!/^\d{6}$/.test(code.trim())) return setProblem("Enter the 6-digit code from the email.");
      const res = await api<{ number: string }>(`/api/user/passports/${row.id}/reveal`, { body: { code: code.trim(), challengeToken: token }, timeoutMs: 30_000 });
      setNumber(res.number);
      setLeft(SHOW_FOR);
    } catch (err) {
      setProblem(guestMessage(err, "That didn't work. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={row !== null}
      onClose={onClose}
      size="sm"
      labelledBy="reveal-title"
      busy={busy}
      header={<h2 id="reveal-title" className="t-title text-ink">{(row ?? last)?.fullName}&rsquo;s passport number</h2>}
      footer={
        number ? (
          <ModalFooter>
            <button type="button" onClick={onClose} className="btn btn-ghost-paper">
              Hide now
            </button>
          </ModalFooter>
        ) : (
          <ModalFooter>
            <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost-paper">
              Cancel
            </button>
            <button type="submit" form="reveal-form" disabled={busy || !email} aria-busy={busy} className="btn btn-crimson min-w-40">
              {busy ? <Spinner size={14} className="text-ivory" /> : null}
              {busy ? (token ? "Checking" : "Sending") : token ? "Show number" : "Email me a code"}
            </button>
          </ModalFooter>
        )
      }
    >
      {number ? (
        <div className="grid gap-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-paper-line bg-paper-50 px-4 py-3">
            <span className="tnum font-mono text-2xl font-semibold tracking-[0.12em] text-ink">{number}</span>
            <button type="button" onClick={() => copy(number, "Passport number")} className="btn btn-ghost-paper">
              Copy
            </button>
          </div>
          <p className="text-sm text-ink-muted" aria-live="polite">
            Hidden again in <span className="tnum">{left}</span> seconds.
          </p>
        </div>
      ) : (
        <form id="reveal-form" onSubmit={submit} noValidate className="grid gap-4">
          {!token ? (
            <p className="text-sm text-ink-soft">
              To show the full number, we&rsquo;ll email a code to <strong className="text-ink">{email}</strong>. This keeps it safe if someone else has your phone.
            </p>
          ) : (
            <div className="field">
              <label htmlFor="reveal-code">Code from the email</label>
              <input
                id="reveal-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, ""));
                  if (problem) setProblem(null);
                }}
                className="tnum tracking-[0.3em]"
                aria-invalid={!!problem || undefined}
                aria-describedby="reveal-status"
              />
            </div>
          )}
          <p id="reveal-status" role={problem ? "alert" : undefined} className={`min-h-5 text-sm ${problem ? "text-crimson" : "text-ink-muted"}`}>
            {problem ?? (token ? `Sent to ${email}. It works for 10 minutes.` : "")}
          </p>
        </form>
      )}
    </Modal>
  );
}

/* ─────────────────────────── Delete ─────────────────────────── */

function DeletePassport({ row, onClose }: { row: Row | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const [openedFor, setOpenedFor] = useState<Row | null>(null);
  // Keeps the name and title steady while the sheet animates closed.
  const [last, setLast] = useState<Row | null>(null);
  if (row !== openedFor) {
    setOpenedFor(row);
    if (row) setLast(row);
    if (row) setProblem(null);
  }

  const remove = async () => {
    if (!row || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await api(`/api/user/passports/${row.id}`, { method: "DELETE" });
      await qc.invalidateQueries({ queryKey: KEY });
      toast.success(`${row.fullName}’s passport deleted`);
      onClose();
    } catch (err) {
      setProblem(guestMessage(err, "We couldn't delete it. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      isOpen={row !== null}
      onClose={onClose}
      size="sm"
      labelledBy="delete-passport-title"
      busy={busy}
      header={<h2 id="delete-passport-title" className="t-title text-ink">Delete {(row ?? last)?.fullName}&rsquo;s passport?</h2>}
      footer={
        <ModalFooter>
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-ghost-paper">
            Keep it
          </button>
          <button type="button" onClick={remove} disabled={busy} aria-busy={busy} className="btn btn-crimson min-w-40">
            {busy ? <Spinner size={14} className="text-ivory" /> : null}
            {busy ? "Deleting" : "Delete passport"}
          </button>
        </ModalFooter>
      }
    >
      <div className="grid gap-3 text-sm text-ink-soft">
        <p>It&rsquo;s removed from your account for good. You can add it again any time.</p>
        <p>Trips you&rsquo;ve already sent it for keep their own copy until 30 days after you&rsquo;re back, so we can still arrange them.</p>
        {problem && (
          <p role="alert" className="text-crimson">
            {problem}
          </p>
        )}
      </div>
    </Modal>
  );
}

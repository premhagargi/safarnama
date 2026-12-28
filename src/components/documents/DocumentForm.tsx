"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ApiError, apiUpload, guestMessage } from "@/lib/client-api";
import { plainNationality } from "@passport/core/countries";
import type { Field } from "@passport/core/types";
import { Doubt } from "@/components/passports/scan/Doubt";
import { PagePhoto } from "@/components/passports/scan/PagePhoto";
import { ScanEntry } from "@/components/passports/scan/ScanEntry";
import type { Scan } from "@/lib/passport-scan/page-reader";
import { checkDetails, DOC_TYPES, FILE_ACCEPT, MAX_FILE_BYTES } from "@/lib/documents/rules";
import { fullNameOf, type PassportView } from "@/lib/passports/rules";

type SavedPassportOption = { id: string; fullName: string; passport: PassportView };

/**
 * Passports saved in the guest's own account, when they're signed in to it.
 * Anyone else (or a link opened while signed out) just gets the empty form.
 */
function useSavedPassports(enabled: boolean) {
  const [options, setOptions] = useState<SavedPassportOption[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    fetch("/api/user/passports/", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { data?: { travellers?: Array<{ id: string; fullName: string; passport: PassportView | null }> } } | null) => {
        if (!live) return;
        setSignedIn(!!body?.data);
        const list = body?.data?.travellers ?? [];
        setOptions(list.filter((t): t is SavedPassportOption => !!t.passport && t.passport.status !== "EXPIRED"));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [enabled]);
  return { options, signedIn };
}

/** This form's fields, and the scanned details each one holds. */
const HOLDS: Record<string, Field[]> = { fullName: ["givenNames", "surname"], number: ["number"], nationality: ["nationality"], dob: ["dob"], expiry: ["expiresOn"] };

type Saved = { label: string; last4: string; status: "SUBMITTED" | "CHECKED" | "REJECTED"; note: string | null };

/** Phone photos are often over the limit, so large images are resized before upload. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= MAX_FILE_BYTES / 2) return file;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 2200 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    return blob && blob.size < file.size ? new File([blob], "document.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // the server still checks the size
  }
}

export function DocumentForm({
  token,
  index,
  title,
  defaultName,
  passportOnly,
  saved,
  startOpen,
  readOnly = false,
  children,
}: {
  token: string;
  index: number;
  title: string;
  defaultName: string;
  passportOnly: boolean;
  saved: Saved | null;
  startOpen: boolean;
  /** Everything's in: show where it stands, with nothing to change. */
  readOnly?: boolean;
  /** More for this traveller, under the passport: their visa. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [docType, setDocType] = useState<string>(passportOnly ? "PASSPORT" : "VOTER_ID");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ field: string; message: string } | null>(null);
  const passport = docType === "PASSPORT";
  const id = (name: string) => `t${index}-${name}`;
  const formRef = useRef<HTMLFormElement>(null);
  const { options: savedPassports, signedIn } = useSavedPassports(open && saved?.status !== "CHECKED");
  const [useSaved, setUseSaved] = useState<SavedPassportOption | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  /** Scanned fields the passport can't prove by itself, with what was read, waiting for the guest's yes. */
  const [doubts, setDoubts] = useState<Record<string, string>>({});
  const [active, setActive] = useState<string | null>(null);

  const put = (name: string, value: string) => {
    const el = formRef.current?.elements.namedItem(name);
    if (el instanceof HTMLInputElement) el.value = value;
  };
  const settle = (name: string) => setDoubts((all) => Object.fromEntries(Object.entries(all).filter(([field]) => field !== name)));

  /** Fills the form from a scan, and attaches the scanned page as the photo this form already asks for. */
  const takeScan = (result: Scan) => {
    const { details: d, confirm, missing } = result.draft;
    const read: Record<string, string> = { fullName: fullNameOf(d), number: d.number, nationality: plainNationality(d.nationality), dob: d.dob, expiry: d.expiresOn };
    for (const [name, value] of Object.entries(read)) put(name, value);
    const files = new DataTransfer();
    files.items.add(result.photo);
    const input = formRef.current?.elements.namedItem("file");
    if (input instanceof HTMLInputElement) input.files = files.files;
    setDoubts(Object.fromEntries(Object.entries(read).filter(([name]) => HOLDS[name].some((f) => confirm.includes(f) || missing.includes(f)))));
    setScan(result);
    setUseSaved(null);
    setProblem(null);
    setActive(null);
  };

  /** Fills the form from a saved passport. The number stays on the server. */
  const pickSaved = (travellerId: string) => {
    const pick = savedPassports.find((p) => p.id === travellerId) ?? null;
    setUseSaved(pick);
    setProblem(null);
    const form = formRef.current;
    if (!form || !pick) return;
    if (!passportOnly) setDocType("PASSPORT");
    setScan(null);
    setDoubts({});
    put("fullName", fullNameOf(pick.passport));
    put("nationality", pick.passport.nationality);
    put("dob", pick.passport.dob);
    put("expiry", pick.passport.expiresOn);
    put("number", "");
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const fail = (field: string, message: string) => {
      setProblem({ field, message });
      formEl.querySelector<HTMLElement>(`[name="${field}"]`)?.focus();
    };
    const [ask] = passport ? Object.keys(doubts) : [];
    if (ask) {
      const note = document.getElementById(id(`${ask}-check`));
      note?.scrollIntoView({ block: "center", behavior: "smooth" });
      return note?.focus({ preventScroll: true });
    }
    // Same rules as the server, so mistakes show before anything is uploaded.
    const today = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
    const entries = Object.fromEntries(form.entries()) as Record<string, unknown>;
    // With a saved passport the number is added on the server; check the rest with a stand-in.
    const usingSaved = !!useSaved && !String(entries.number ?? "").trim();
    const checked = checkDetails(usingSaved ? { ...entries, number: "A0000000" } : entries, { passportOnly, end: today, today });
    if (!checked.ok) return fail(checked.field, checked.message);
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return fail("file", "Add a photo or scan of the document.");
    if (form.get("consent") !== "yes") return fail("consent", "Please tick the box so we can keep this.");

    setBusy(true);
    setProblem(null);
    try {
      const small = await shrink(file);
      if (small.size > MAX_FILE_BYTES) return fail("file", "That file is over 3.5 MB. Choose a smaller one.");
      form.set("file", small);
      form.set("traveller", String(index));
      if (usingSaved && useSaved) form.set("savedPassport", useSaved.id);
      else form.delete("savedPassport");
      await apiUpload(`/api/documents/${token}`, form);
      setOpen(false);
      const who = String(form.get("fullName") ?? "").trim() || title.replace(/ \(lead\)$/, "");
      toast.success(`${passport ? "Passport" : "ID"} for ${who} sent securely`, { description: "We'll check it and tell you if anything needs changing." });
      router.refresh();
    } catch (err) {
      const field = err instanceof ApiError && err.code?.startsWith("FIELD_") ? err.code.slice(6) : "form";
      fail(field, guestMessage(err, "We couldn't save that. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const errorFor = (field: string) =>
    problem?.field === field ? (
      <p id={id(`${field}-error`)} role="alert" className="t-body-sm text-crimson">
        {problem.message}
      </p>
    ) : null;
  const aria = (field: string) => ({
    id: id(field),
    name: field,
    "aria-invalid": problem?.field === field || undefined,
    "aria-describedby": problem?.field === field ? id(`${field}-error`) : undefined,
  });
  const text = (field: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="field">
      <label htmlFor={id(field)}>{label}</label>
      <input {...aria(field)} {...props} onFocus={() => setActive(field)} />
      {errorFor(field) ??
        (passport && field in doubts ? (
          <Doubt id={id(`${field}-check`)} field={HOLDS[field][0]} value={doubts[field]} question={field === "fullName" ? "Does the photo say the full name is" : undefined} onYes={() => settle(field)} onLook={() => setActive(field)} />
        ) : null)}
    </div>
  );
  const at = active && active in HOLDS ? active : (Object.keys(doubts)[0] ?? null);

  const status = !saved
    ? "Not sent yet"
    : saved.status === "REJECTED"
      ? "Needs sending again"
      : `${saved.label} ending ${saved.last4}, ${saved.status === "CHECKED" ? "checked" : "received"}`;

  return (
    <div className="rounded-3xl border border-paper-line bg-paper-0 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold text-ink">{title}</h2>
          <p className={`t-body-sm ${saved?.status === "REJECTED" ? "text-crimson" : "text-ink-muted"}`}>{status}</p>
          {saved?.status === "REJECTED" && saved.note && <p className="t-body-sm text-ink-soft">{saved.note}</p>}
        </div>
        {saved?.status !== "CHECKED" && !readOnly && (
          open ? (
            // Open: a quiet minimise control, not a Close button.
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={busy}
              aria-expanded
              aria-label={`Minimise ${title}`}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-paper-50 hover:text-ink disabled:opacity-50"
            >
              <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
                <path d="M5 10h10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          ) : (
            <button type="button" onClick={() => setOpen(true)} disabled={busy} aria-expanded={false} className="btn btn-ghost-paper">
              {saved ? "Replace" : "Add details"}
            </button>
          )
        )}
      </div>

      {open && !readOnly && saved?.status !== "CHECKED" && (
        <form
          ref={formRef}
          onSubmit={submit}
          onChange={(e) => {
            setProblem(null);
            if (e.target instanceof HTMLInputElement && e.target.name in doubts) settle(e.target.name);
          }}
          noValidate
          className="mt-6 grid items-start gap-5 sm:grid-cols-2"
        >
          {savedPassports.length > 0 && (
            <div className="field sm:col-span-2">
              <label htmlFor={id("saved")}>Fill from a saved passport</label>
              <select id={id("saved")} value={useSaved?.id ?? ""} onChange={(e) => pickSaved(e.target.value)}>
                <option value="">Type the details instead</option>
                {savedPassports.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}, ending {p.passport.last4}
                  </option>
                ))}
              </select>
              <p className="t-body-sm text-ink-muted">From Passports in your account. You still add a photo of the page for this trip.</p>
            </div>
          )}
          {passportOnly ? (
            <input type="hidden" name="docType" value="PASSPORT" />
          ) : (
            <div className="field">
              <label htmlFor={id("docType")}>Document</label>
              <select {...aria("docType")} value={docType} onChange={(e) => setDocType(e.target.value)}>
                {DOC_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              {errorFor("docType")}
            </div>
          )}
          {passport && scan && (
            // Stays in view under the page's bar while the form scrolls, so every line can be compared.
            <div className="sticky top-16 z-10 -mx-5 bg-paper-0 px-5 py-3 sm:col-span-2">
              <PagePhoto page={scan.page} spots={scan.spots} field={at ? HOLDS[at][0] : null} />
              <p className="t-body-sm mt-2 text-ink-soft">Check every line against your photo, then send it.</p>
            </div>
          )}
          {passport && (
            <div className="sm:col-span-2">
              <ScanEntry traveller={defaultName.trim().split(/\s+/)[0] || undefined} promise="Nothing is sent until you press Send." done={!!scan} onScan={takeScan} />
            </div>
          )}
          {text("fullName", "Name as on the document", { defaultValue: defaultName, maxLength: 120, autoComplete: "off" })}
          {text("number", passport ? "Passport number" : "Document number", {
            maxLength: 24,
            autoComplete: "off",
            autoCapitalize: "characters",
            spellCheck: false,
            placeholder: useSaved ? `Saved number ending ${useSaved.passport.last4} will be used` : undefined,
          })}
          {passport && signedIn && savedPassports.length === 0 && (
            <p className="t-body-sm text-ink-muted sm:col-span-2">
              Next time, save passports in your account under{" "}
              <a href="/account/passports/" target="_blank" rel="noopener" className="font-semibold text-ink underline underline-offset-4">
                Passports
              </a>{" "}
              and this form fills in for you.
            </p>
          )}
          {passport && text("nationality", "Nationality", { defaultValue: "Indian", maxLength: 60 })}
          {text("dob", "Date of birth", { type: "date" })}
          {text("expiry", passport ? "Passport expires on" : "Expires on (if it does)", { type: "date" })}
          <div className="field sm:col-span-2">
            <label htmlFor={id("file")}>{passport ? "Photo of the page with your picture" : "Photo or scan of the document"}</label>
            <input {...aria("file")} type="file" accept={FILE_ACCEPT} />
            <p className="t-body-sm text-ink-muted">{passport && scan ? "Your scanned page is attached. Choose another file to replace it." : "JPG, PNG or PDF, up to 3.5 MB. Large photos are resized for you."}</p>
            {errorFor("file")}
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <label className="check text-ink-soft">
              <input type="checkbox" name="consent" value="yes" />
              <span>One X Destiny may keep this to arrange my trip. For anyone under 18, I&rsquo;m their parent or guardian, or have that person&rsquo;s permission.</span>
            </label>
            {errorFor("consent")}
          </div>
          <div className="grid justify-items-start gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} aria-busy={busy} className="btn btn-crimson min-w-48 disabled:cursor-wait disabled:opacity-70">
              {busy ? "Sending securely" : passport && scan ? "It matches, send it" : "Send securely"}
            </button>
            {errorFor("form")}
          </div>
        </form>
      )}
      {children}
    </div>
  );
}

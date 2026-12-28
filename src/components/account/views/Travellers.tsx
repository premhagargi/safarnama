"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { api } from "@/lib/client-api";
import { toastError } from "@/lib/error-toast";
import { useIntentKey } from "@/lib/use-intent-key";
import { useTravellers } from "../data";
import type { SavedTravellerItem } from "../types";
import { EmptyState, fieldClass, LoadError, Loading, PageTitle } from "../ui";

const SELECTS = {
  relationship: [["SELF", "Myself"], ["SPOUSE", "Spouse"], ["CHILD", "Child"], ["PARENT", "Parent"], ["FRIEND", "Friend"], ["COLLEAGUE", "Colleague"], ["OTHER", "Other"]],
  gender: [["MALE", "Male"], ["FEMALE", "Female"], ["OTHER", "Other"]],
  dietary: [["Standard", "Standard"], ["Vegetarian", "Vegetarian"], ["Vegan", "Vegan"], ["Jain", "Jain"], ["Gluten-Free", "Gluten-free"]],
  idType: [["VOTER_ID", "Voter ID"], ["DRIVING_LICENSE", "Driving licence"]],
};

const BLANK = {
  fullName: "",
  relationship: "FRIEND",
  gender: "",
  dateOfBirth: "",
  phone: "",
  email: "",
  dietary: "Standard",
  idType: "VOTER_ID",
  idNumber: "",
  isLead: false,
};

type Draft = typeof BLANK & { id?: string; savedLast4?: string | null; removeId?: boolean };

const toDraft = (t: SavedTravellerItem): Draft => ({
  id: t.id,
  fullName: t.fullName,
  relationship: t.relationship ?? "FRIEND",
  gender: t.gender ?? "",
  dateOfBirth: t.dateOfBirth ?? "",
  phone: t.phone ?? "",
  email: t.email ?? "",
  dietary: t.dietary || "Standard",
  idType: t.idType ?? "VOTER_ID",
  idNumber: "",
  savedLast4: t.idLast4,
  isLead: t.isLead,
});

const label = (options: string[][], value: string | null) => options.find(([v]) => v === value)?.[1];

export function Travellers() {
  const { data: travellers, isPending, isError, error, isFetching, refetch } = useTravellers();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState<"save" | "remove" | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const busy = pending !== null;
  // The sheet keeps showing the traveller it was opened for while it slides away.
  const [view, setView] = useState<Draft | null>(null);
  if (draft && draft !== view) setView(draft);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const set = (key: keyof Draft, value: string | boolean) => {
    if (key === "fullName") setNameError(null);
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  };
  const open = (next: Draft) => {
    setNameError(null);
    setConfirmRemove(false);
    setDraft(next);
  };
  const add = () => {
    const first = !travellers?.length;
    open({ ...BLANK, relationship: first ? "SELF" : "FRIEND", isLead: first });
  };

  const intent = useIntentKey();

  // On failure the dialog stays open with everything typed, and the toast offers the same step again.
  const run = async (kind: "save" | "remove", request: () => Promise<unknown>, done: string, failed: string, again: () => void) => {
    setPending(kind);
    try {
      await request();
      toast.success(done);
      intent.reset();
      setDraft(null);
      void refetch();
    } catch (e) {
      toastError(failed, e, { retry: again });
    } finally {
      setPending(null);
    }
  };

  const save = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!draft || busy) return;
    if (draft.fullName.trim().length < 2) {
      setNameError("Enter their full name, as it is on their ID.");
      document.getElementById("traveller-fullName")?.focus();
      return;
    }
    const { id, savedLast4: _saved, removeId, idNumber: typed, idType, ...fields } = draft;
    const idNumber = typed.trim();
    const body = {
      ...fields,
      fullName: fields.fullName.trim(),
      gender: fields.gender || null,
      dateOfBirth: fields.dateOfBirth.trim() || null,
      phone: fields.phone.trim() || null,
      email: fields.email.trim().toLowerCase() || null,
      // Sent only when it changes: an empty box keeps the saved number.
      ...(idNumber ? { idType, idNumber } : removeId ? { idNumber: "" } : {}),
    };
    const name = body.fullName;
    void run(
      "save",
      () =>
        id
          ? api(`/api/user/travellers/${id}`, { method: "PATCH", body })
          : api("/api/user/travellers", { method: "POST", body, idempotencyKey: intent.keyFor(body) }),
      id ? `${name}'s details saved` : `${name} added to your travellers`,
      `Couldn't save ${name}`,
      // Sends the form as it is now, so anything changed since is included.
      () => (document.getElementById("traveller-form") as HTMLFormElement | null)?.requestSubmit(),
    );
  };

  const remove = (confirmed = false) => {
    if (!draft?.id || busy) return;
    // The first press asks in the sheet itself; the second removes.
    if (!confirmed && !confirmRemove) return setConfirmRemove(true);
    const { id, fullName } = draft;
    void run("remove", () => api(`/api/user/travellers/${id}`, { method: "DELETE" }), `${fullName} removed`, `Couldn't remove ${fullName}`, () => remove(true));
  };

  const select = (key: keyof typeof SELECTS, title: string) => (
    <label className="grid gap-1.5 text-sm font-semibold">
      {title}
      <select value={view?.[key] ?? ""} onChange={(e) => set(key, e.target.value)} className={fieldClass}>
        {key === "gender" ? <option value="">Not specified</option> : null}
        {/* Older entries may still hold a passport number here; keep it readable until it's moved. */}
        {key === "idType" && view?.idType === "PASSPORT" ? <option value="PASSPORT">Passport (move it to Passports)</option> : null}
        {SELECTS[key].map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );

  const input = (key: "fullName" | "dateOfBirth" | "phone" | "email" | "idNumber", title: string, type = "text", placeholder = "") => {
    const error = key === "fullName" ? nameError : null;
    return (
      <label className="grid gap-1.5 text-sm font-semibold">
        {title}
        <input
          id={`traveller-${key}`}
          type={type}
          value={view?.[key] ?? ""}
          onChange={(e) => set(key, e.target.value)}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `traveller-${key}-error` : undefined}
          className={`${fieldClass} ${error ? "border-crimson" : ""}`}
        />
        {error ? (
          <span id={`traveller-${key}-error`} role="alert" className="text-sm font-normal text-crimson">
            {error}
          </span>
        ) : null}
      </label>
    );
  };

  return (
    <>
      <PageTitle title="Travellers" intro="Save the people you book for and checkout fills in their details." />

      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError what="your travellers" error={error} retrying={isFetching} onRetry={() => void refetch()} />
      ) : travellers.length === 0 ? (
        <EmptyState icon="customers" title="No travellers yet" text="Add yourself first, then anyone you travel with.">
          <button type="button" onClick={add} className="btn btn-crimson">Add traveller</button>
        </EmptyState>
      ) : (
        <div className="grid max-w-2xl gap-4">
          <ul className="divide-y divide-paper-line">
            {travellers.map((t) => (
              <li key={t.id} className="flex items-center gap-4 py-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-paper-100 font-bold">
                  {t.fullName[0].toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{t.fullName}</span>
                  <span className="block text-sm text-ink-muted">
                    {[label(SELECTS.relationship, t.relationship), t.dietary, t.isLead ? "Primary" : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <button type="button" onClick={() => open(toDraft(t))} className="min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4">
                  Edit
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={add} className="btn btn-crimson justify-self-start">Add traveller</button>
        </div>
      )}

      <Modal
        isOpen={draft !== null}
        onClose={() => setDraft(null)}
        size="md"
        labelledBy="traveller-title"
        busy={busy}
        closeOnBackdrop={false}
        header={<h2 id="traveller-title" className="t-title text-ink">{view?.id ? "Edit traveller" : "Add traveller"}</h2>}
        footer={
          confirmRemove && view?.id ? (
            <ModalFooter layout="between">
              <p className="text-sm font-semibold text-ink" role="alert">Remove {view.fullName} from your travellers?</p>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setConfirmRemove(false)} disabled={busy} className="min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4">
                  Keep
                </button>
                <button type="button" onClick={() => remove(true)} disabled={busy} aria-busy={pending === "remove"} className="btn btn-crimson min-w-32">
                  {pending === "remove" ? <Spinner size={14} className="text-ivory" /> : null}
                  {pending === "remove" ? "Removing" : "Remove"}
                </button>
              </div>
            </ModalFooter>
          ) : (
          <ModalFooter layout="between">
            {view?.id ? (
              <button type="button" onClick={() => remove()} disabled={busy} className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-crimson underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-60">
                {pending === "remove" ? <Spinner size={14} /> : null}
                {pending === "remove" ? "Removing" : "Remove"}
              </button>
            ) : (
              <button type="button" onClick={() => setDraft(null)} disabled={busy} className="min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4">
                Cancel
              </button>
            )}
            <button type="submit" form="traveller-form" disabled={busy} aria-busy={pending === "save"} className="btn btn-crimson min-w-32">
              {pending === "save" ? <Spinner size={14} className="text-ivory" /> : null}
              {pending === "save" ? "Saving" : "Save"}
            </button>
          </ModalFooter>
          )
        }
      >
        <form id="traveller-form" onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">{input("fullName", "Full name, as on their ID")}</div>
          {select("relationship", "Relationship")}
          {select("gender", "Gender")}
          {input("dateOfBirth", "Date of birth or age", "text", "YYYY-MM-DD or 28")}
          {select("dietary", "Food preference")}
          {input("phone", "Phone", "tel")}
          {input("email", "Email", "email")}
          {select("idType", "ID for trips in India")}
          {input("idNumber", "ID number (optional)", "text", view?.savedLast4 && !view.removeId ? `Saved, ends ${view.savedLast4}` : "")}
          <p className="text-sm text-ink-muted sm:col-span-2">
            Passports have their own page, with every detail a trip abroad needs.{" "}
            <Link href="/account/passports/" className="font-semibold text-ink underline underline-offset-4">Open Passports</Link>
          </p>
          {view?.savedLast4 ? (
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold sm:col-span-2">
              <input type="checkbox" checked={view.removeId ?? false} onChange={(e) => set("removeId", e.target.checked)} className="h-5 w-5 accent-crimson" />
              Remove the saved ID number
            </label>
          ) : null}
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold sm:col-span-2">
            <input type="checkbox" checked={view?.isLead ?? false} onChange={(e) => set("isLead", e.target.checked)} className="h-5 w-5 accent-crimson" />
            Primary traveller at checkout
          </label>
        </form>
      </Modal>
    </>
  );
}

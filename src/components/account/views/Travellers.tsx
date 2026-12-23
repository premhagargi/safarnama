"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { api, ApiError } from "@/lib/client-api";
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
  const { data: travellers, isPending, isError, refetch } = useTravellers();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof Draft, value: string | boolean) => setDraft((d) => (d ? { ...d, [key]: value } : d));
  const add = () => {
    const first = !travellers?.length;
    setDraft({ ...BLANK, relationship: first ? "SELF" : "FRIEND", isLead: first });
  };

  const intent = useIntentKey();

  const run = async (request: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await request();
      toast.success(done);
      intent.reset();
      setDraft(null);
      await refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (draft.fullName.trim().length < 2) return void toast.error("Enter the full name.");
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
    void run(
      () =>
        id
          ? api(`/api/user/travellers/${id}`, { method: "PATCH", body })
          : api("/api/user/travellers", { method: "POST", body, idempotencyKey: intent.keyFor(body) }),
      id ? "Traveller updated" : "Traveller added",
    );
  };

  const remove = () => {
    if (!draft?.id || !window.confirm(`Remove ${draft.fullName}?`)) return;
    void run(() => api(`/api/user/travellers/${draft.id}`, { method: "DELETE" }), "Traveller removed");
  };

  const select = (key: keyof typeof SELECTS, title: string) => (
    <label className="grid gap-1.5 text-[0.9375rem] font-semibold">
      {title}
      <select value={draft?.[key] ?? ""} onChange={(e) => set(key, e.target.value)} className={fieldClass}>
        {key === "gender" ? <option value="">Not specified</option> : null}
        {/* Older entries may still hold a passport number here; keep it readable until it's moved. */}
        {key === "idType" && draft?.idType === "PASSPORT" ? <option value="PASSPORT">Passport (move it to Passports)</option> : null}
        {SELECTS[key].map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );

  const input = (key: "fullName" | "dateOfBirth" | "phone" | "email" | "idNumber", title: string, type = "text", placeholder = "") => (
    <label className="grid gap-1.5 text-[0.9375rem] font-semibold">
      {title}
      <input
        type={type}
        required={key === "fullName"}
        value={draft?.[key] ?? ""}
        onChange={(e) => set(key, e.target.value)}
        placeholder={placeholder}
        className={fieldClass}
      />
    </label>
  );

  return (
    <>
      <PageTitle title="Travellers" intro="Save the people you book for and checkout fills in their details." />

      {isPending ? (
        <Loading />
      ) : isError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : travellers.length === 0 ? (
        <EmptyState icon="customers" title="No travellers yet" text="Add yourself first, then anyone you travel with.">
          <button type="button" onClick={add} className="btn btn-crimson">Add traveller</button>
        </EmptyState>
      ) : (
        <div className="grid max-w-2xl gap-4">
          <ul className="divide-y divide-paper-line">
            {travellers.map((t) => (
              <li key={t.id} className="flex items-center gap-4 py-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-rose-soft font-bold">
                  {t.fullName[0].toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{t.fullName}</span>
                  <span className="mt-0.5 block text-[0.9375rem] text-ink-muted">
                    {[label(SELECTS.relationship, t.relationship), t.dietary, t.isLead ? "Primary" : null].filter(Boolean).join(", ")}
                  </span>
                </span>
                <button type="button" onClick={() => setDraft(toDraft(t))} className="min-h-11 cursor-pointer px-1 text-base font-semibold underline underline-offset-4">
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
        header={<h2 id="traveller-title" className="t-title text-ink">{draft?.id ? "Edit traveller" : "Add traveller"}</h2>}
        footer={
          <ModalFooter layout="between">
            {draft?.id ? (
              <button type="button" onClick={remove} disabled={busy} className="min-h-11 cursor-pointer text-sm font-semibold text-crimson underline underline-offset-4">
                Remove
              </button>
            ) : (
              <button type="button" onClick={() => setDraft(null)} disabled={busy} className="min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4">
                Cancel
              </button>
            )}
            <button type="submit" form="traveller-form" disabled={busy} className="btn btn-crimson">
              {busy ? "Saving…" : "Save"}
            </button>
          </ModalFooter>
        }
      >
        <form id="traveller-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">{input("fullName", "Full name, as on their ID")}</div>
          {select("relationship", "Relationship")}
          {select("gender", "Gender")}
          {input("dateOfBirth", "Date of birth or age", "text", "YYYY-MM-DD or 28")}
          {select("dietary", "Food preference")}
          {input("phone", "Phone", "tel")}
          {input("email", "Email", "email")}
          {select("idType", "ID for trips in India")}
          {input("idNumber", "ID number (optional)", "text", draft?.savedLast4 && !draft.removeId ? `Saved, ends ${draft.savedLast4}` : "")}
          <p className="text-sm text-ink-muted sm:col-span-2">
            Passports have their own page, with every detail a trip abroad needs.{" "}
            <Link href="/account/passports/" className="font-semibold text-ink underline underline-offset-4">Open Passports</Link>
          </p>
          {draft?.savedLast4 ? (
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold sm:col-span-2">
              <input type="checkbox" checked={draft.removeId ?? false} onChange={(e) => set("removeId", e.target.checked)} className="h-5 w-5 accent-crimson" />
              Remove the saved ID number
            </label>
          ) : null}
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold sm:col-span-2">
            <input type="checkbox" checked={draft?.isLead ?? false} onChange={(e) => set("isLead", e.target.checked)} className="h-5 w-5 accent-crimson" />
            Primary traveller at checkout
          </label>
        </form>
      </Modal>
    </>
  );
}

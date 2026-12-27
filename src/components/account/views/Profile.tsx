"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useOrigin } from "@/components/origin/OriginContext";
import { ORIGINS, originName } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { Spinner } from "@/components/ui/Spinner";
import { api } from "@/lib/client-api";
import { toastError } from "@/lib/error-toast";
import { useSession } from "@/lib/scout-session";
import { fieldClass, PageTitle } from "../ui";
import { YourData } from "../YourData";

type Key = "name" | "originCity" | "travelStyle" | "companyName" | "gstin";

const PACE: [string, string][] = [
  ["slow_deliberate", "Slow and unhurried"],
  ["high_altitude", "Mountains and high altitude"],
  ["heritage_culture", "Heritage, architecture and arts"],
  ["desert_safari", "Deserts and stargazing"],
];

const FIELDS: { key: Key; label: string; options?: [string, string][]; placeholder?: string }[] = [
  { key: "name", label: "Full name" },
  { key: "originCity", label: "Home city", options: ORIGINS.map((o) => [o.slug, o.name]) },
  { key: "travelStyle", label: "Travel style", options: PACE },
  { key: "companyName", label: "Company for invoices", placeholder: "Acme Ventures Pvt Ltd" },
  { key: "gstin", label: "GSTIN", placeholder: "29AAAAA0000A1Z5" },
];

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** One row per detail; only the row being edited turns into an input. */
export function Profile() {
  const { me, refresh } = useSession();
  const { setOrigin } = useOrigin();
  const [editing, setEditing] = useState<Key | null>(null);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!me) return null;

  const startEdit = (key: Key) => {
    setDraft(me[key] ?? "");
    setProblem(null);
    setEditing(key);
  };

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editing || saving) return;
    const label = FIELDS.find((f) => f.key === editing)?.label ?? "Detail";
    const value = editing === "gstin" ? draft.trim().toUpperCase() : draft.trim();
    if (editing === "name" && value.length < 2) return setProblem("Enter your full name, at least two letters.");
    if (editing === "gstin" && value && !GSTIN.test(value)) return setProblem("A GSTIN is 15 characters, like 29AAAAA0000A1Z5. Check it against your certificate.");

    setSaving(true);
    try {
      await api("/api/user/profile", { method: "PATCH", body: { [editing]: value || null } });
      if (editing === "originCity" && value) setOrigin(value as OriginCity);
      await refresh();
      setEditing(null);
      toast.success(value ? `${label} saved` : `${label} removed`);
    } catch (err) {
      toastError(`Couldn't save your ${label.toLowerCase()}`, err, {
        retry: () => (document.getElementById("profile-edit") as HTMLFormElement | null)?.requestSubmit(),
      });
    } finally {
      setSaving(false);
    }
  };

  const shown = (key: Key) => {
    const value = me[key];
    if (!value) return "Not added";
    if (key === "originCity") return originName(value as OriginCity);
    if (key === "travelStyle") return PACE.find(([v]) => v === value)?.[1] ?? value;
    return value;
  };

  const readOnly = [
    { label: "Email", value: me.email },
    { label: "Mobile", value: me.phone || "Not added" },
  ];

  return (
    <>
      <PageTitle title="Personal information" />
      <ul className="max-w-2xl divide-y divide-paper-line">
        {FIELDS.map((field) => (
          <li key={field.key} className="py-4">
            {editing === field.key ? (
              <form id="profile-edit" onSubmit={save} noValidate className="grid gap-3">
                <label className="grid gap-1.5 font-semibold">
                  {field.label}
                  {field.options ? (
                    <select autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} disabled={saving} className={fieldClass}>
                      <option value="">Choose one</option>
                      {field.options.map(([value, text]) => (
                        <option key={value} value={value}>{text}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      autoFocus
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        setProblem(null);
                      }}
                      placeholder={field.placeholder}
                      aria-invalid={problem ? true : undefined}
                      aria-describedby={problem ? "profile-edit-error" : undefined}
                      className={`${fieldClass} ${problem ? "border-crimson" : ""}`}
                    />
                  )}
                </label>
                {problem ? (
                  <p id="profile-edit-error" role="alert" className="text-sm text-crimson">
                    {problem}
                  </p>
                ) : null}
                <div className="flex gap-3">
                  <button type="submit" disabled={saving} aria-busy={saving} className="btn btn-crimson min-w-28">
                    {saving ? <Spinner size={14} className="text-ivory" /> : null}
                    {saving ? "Saving" : "Save"}
                  </button>
                  <button type="button" onClick={() => setEditing(null)} disabled={saving} className="btn btn-ghost-paper">
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p>{field.label}</p>
                  <p className="break-words text-sm text-ink-muted">{shown(field.key)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => startEdit(field.key)}
                  aria-label={`${me[field.key] ? "Edit" : "Add"} ${field.label}`}
                  className="min-h-11 shrink-0 cursor-pointer text-sm font-semibold underline underline-offset-4"
                >
                  {me[field.key] ? "Edit" : "Add"}
                </button>
              </div>
            )}
          </li>
        ))}
        {readOnly.map((r) => (
          <li key={r.label} className="py-4">
            <p>{r.label}</p>
            <p className="break-words text-sm text-ink-muted">{r.value}</p>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-ink-muted">To change your email or mobile number, contact support.</p>
      {me.email && <YourData email={me.email} />}
    </>
  );
}

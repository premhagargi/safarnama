"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { api, guestMessage } from "@/lib/client-api";
import { Spinner } from "@/components/ui/Spinner";
import { Modal, ModalFooter } from "@/components/ui/Modal";
import { fieldClass } from "./ui";
import { useFormCheck } from "@/lib/form-check";

type Action = "download" | "delete";

const COPY: Record<Action, { title: string; body: string; done: string }> = {
  download: { title: "Download your data", body: "You get a file with your profile, bookings, enquiries, messages and reviews.", done: "Download" },
  delete: {
    title: "Delete your account",
    body: "Your profile, saved travellers, enquiries, messages, reviews and ID documents are removed for good. Booking and payment records are kept for 8 years because tax law requires it.",
    done: "Delete account",
  },
};

function saveFile(data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "onexdestiny-my-data.json";
  a.click();
  // Revoking straight away can cancel the download in Safari and Firefox.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Download or delete, each confirmed with a code sent to the account's email. */
export function YourData({ email }: { email: string }) {
  const [action, setAction] = useState<Action | null>(null);
  const formCheck = useFormCheck();
  const [token, setToken] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const open = (next: Action) => {
    setAction(next);
    setToken(null);
    setCode("");
    setProblem(null);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || !action) return;
    if (!formCheck.check(e.currentTarget)) return;
    setBusy(true);
    setProblem(null);
    try {
      if (!token) {
        const sent = await api<{ challengeToken: string }>("/api/auth/otp/send", { body: { email, purpose: "account" } });
        setToken(sent.challengeToken);
        toast.success("Code sent", { description: `Check ${email}. It works for 10 minutes.` });
        return;
      }
      const body = { code: code.trim(), challengeToken: token };
      if (action === "download") {
        saveFile(await api("/api/user/data", { body, timeoutMs: 45_000 }));
        toast.success("Your data is downloading");
        setAction(null);
      } else {
        await api("/api/user/data", { method: "DELETE", body, timeoutMs: 45_000 });
        // A full load clears everything still held in this tab.
        window.location.assign("/?account=deleted");
      }
    } catch (err) {
      setProblem(guestMessage(err, "That didn't work. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const copy = action ? COPY[action] : null;

  return (
    <section aria-labelledby="your-data" className="mt-10 max-w-2xl">
      <h2 id="your-data" className="t-title text-ink">
        Your data
      </h2>
      <p className="mt-2 text-sm text-ink-muted">
        How we use it is in the{" "}
        <Link href="/privacy/" className="underline underline-offset-2">
          privacy policy
        </Link>
        .
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => open("download")} className="btn btn-ghost-paper">
          Download my data
        </button>
        <button type="button" onClick={() => open("delete")} className="min-h-11 cursor-pointer text-sm font-semibold text-crimson underline underline-offset-4">
          Delete my account
        </button>
      </div>

      <Modal isOpen={action !== null} onClose={() => setAction(null)} size="sm" labelledBy="data-title" busy={busy} header={<h2 id="data-title" className="t-title text-ink">{copy?.title}</h2>}>
        <form onSubmit={submit} onChange={formCheck.clear} noValidate className="grid gap-4">
          <p className="text-ink-soft">{copy?.body}</p>
          {token ? (
            <label className="grid gap-1.5 font-semibold">
              6-digit code sent to {email}
              <input autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} className={`${fieldClass} tracking-[0.3em]`} />
            </label>
          ) : (
            <p className="text-sm text-ink-muted">We&rsquo;ll email a code to {email} to check it&rsquo;s you.</p>
          )}
          {formCheck.error ? <p role="alert" className="text-sm text-crimson">{formCheck.error}</p> : null}
          {problem && (
            <p role="alert" className="text-sm text-crimson">
              {problem}
            </p>
          )}
          <ModalFooter layout="between">
            <button type="button" onClick={() => setAction(null)} disabled={busy} className="min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4">
              Close
            </button>
            <button type="submit" disabled={busy} aria-busy={busy} className="btn btn-crimson min-w-44 disabled:cursor-wait disabled:opacity-70">
              {busy ? <Spinner size={14} className="text-ivory" /> : null}
              {busy ? (!token ? "Sending code" : action === "delete" ? "Deleting" : "Preparing file") : token ? copy?.done : "Email me a code"}
            </button>
          </ModalFooter>
        </form>
      </Modal>
    </section>
  );
}

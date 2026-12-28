"use client";

import { useState } from "react";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Field, Input } from "@/components/admin/ui/Field";
import { Icon } from "@/components/admin/ui/Icon";
import { Callout } from "@/components/admin/ui/Callout";
import { useIntentKey } from "@/lib/use-intent-key";
import { errorMessage } from "@/lib/admin/ui/errors";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { newsletterApi } from "../api";
import { MODE_COPY, type NewsletterDetail, type SendMode } from "../types";

type Result = { email: string; ok: boolean; deliveredTo: string | null; error: string | null };
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

export function TestSendDialog({
  open,
  onClose,
  newsletterId,
  flush,
  mode,
}: {
  open: boolean;
  onClose: () => void;
  newsletterId: string;
  flush: () => Promise<NewsletterDetail>;
  mode: SendMode | undefined;
}) {
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [warnings, setWarnings] = useState(0);
  const intent = useIntentKey();

  const addresses = to.split(/[\s,;]+/).map((a) => a.trim().toLowerCase()).filter(Boolean);
  const bad = addresses.filter((a) => !EMAIL.test(a));
  const tooMany = addresses.length > 5;

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setResults(null);
    try {
      const saved = await flush();
      const payload = { to: addresses, version: saved.version };
      const res = await newsletterApi.test(newsletterId, addresses, intent.keyFor(payload));
      intent.reset();
      setResults(res.results);
      setWarnings(res.warnings.length);
    } catch (e) {
      reportIfSessionExpired(e);
      setError(errorMessage(e, "The test didn't send. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (busy) return;
    setResults(null);
    setError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      size="sm"
      title="Send a test"
      description={mode ? MODE_COPY[mode].line : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            {results ? "Done" : "Cancel"}
          </Button>
          <Button variant="primary" icon="send" loading={busy} disabled={bad.length > 0 || tooMany} onClick={send}>
            {results ? "Send again" : "Send test"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field
          label="Send to"
          hint="Leave empty to send it to yourself. Up to five addresses, separated by commas."
          error={bad.length ? `Check ${bad[0]}` : tooMany ? "Five addresses at most" : undefined}
        >
          {(control) => (
            <Input {...control} type="text" inputMode="email" autoComplete="off" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@onexdestiny.com" />
          )}
        </Field>

        <div className="min-h-16" aria-live="polite">
          {error && <Callout tone="danger">{error}</Callout>}
          {results && (
            <ul className="grid gap-1.5">
              {results.map((r) => (
                <li key={r.email} className="flex items-start gap-2 text-[13px]">
                  <Icon name={r.ok ? "checkCircle" : "alert"} size={16} className={r.ok ? "mt-px text-emerald-600" : "mt-px text-red-600"} />
                  <span className="min-w-0">
                    <span className="font-medium text-stone-900">{r.email}</span>
                    <span className="block text-xs text-stone-500">
                      {r.ok
                        ? r.deliveredTo && r.deliveredTo !== r.email
                          ? `Sent to ${r.deliveredTo} because test mode is on`
                          : mode === "sandbox"
                            ? "Recorded. Sandbox sends nothing."
                            : "Sent"
                        : r.error}
                    </span>
                  </span>
                </li>
              ))}
              {warnings > 0 && (
                <li className="mt-1 text-xs text-amber-800">
                  {warnings === 1 ? "One thing" : `${warnings} things`} would stop a real send. Review and send lists them.
                </li>
              )}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}

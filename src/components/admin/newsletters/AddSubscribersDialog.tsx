"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Checkbox, Field, Input, Textarea } from "@/components/admin/ui/Field";
import { Callout } from "@/components/admin/ui/Callout";
import { errorMessage, outcomeUnknown } from "@/lib/admin/ui/errors";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { formatCount } from "@/lib/admin/ui/format";
import { useIntentKey } from "@/lib/use-intent-key";
import { subscriberApi } from "./api";

const EMAIL = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/;
const MAX = 2000;

/** Reads "email", "email, name", "name, email" or "Name <email>", one person a line. */
export function parsePeople(text: string): { people: Array<{ email: string; name?: string }>; bad: string[] } {
  const seen = new Set<string>();
  const people: Array<{ email: string; name?: string }> = [];
  const bad: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const angle = line.match(/^(.*)<([^>]+)>\s*$/);
    let email = "";
    let name = "";
    if (angle) {
      email = angle[2].trim();
      name = angle[1].replace(/["',]/g, "").trim();
    } else {
      const parts = line.split(/[,;\t]/).map((p) => p.trim()).filter(Boolean);
      const at = parts.findIndex((p) => EMAIL.test(p));
      if (at >= 0) {
        email = parts[at];
        name = parts.filter((_, i) => i !== at).join(" ");
      } else email = parts[0] ?? line;
    }
    email = email.toLowerCase();
    if (!EMAIL.test(email)) {
      bad.push(line);
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);
    people.push(name ? { email, name: name.slice(0, 120) } : { email });
  }
  return { people, bad };
}

export function AddSubscribersDialog({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const intent = useIntentKey();
  const parsed = useMemo(() => parsePeople(text), [text]);
  const tooMany = parsed.people.length > MAX;
  const canAdd = parsed.people.length > 0 && !tooMany && consent && note.trim().length > 0;

  const close = () => {
    if (busy) return;
    onClose();
  };

  const add = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    const consentNote = note.trim();
    try {
      const r = await subscriberApi.add(parsed.people, consentNote, intent.keyFor({ people: parsed.people, consentNote }));
      intent.reset();
      const extra = [
        r.alreadySubscribed ? `${formatCount(r.alreadySubscribed)} already on the list` : "",
        r.notReAdded ? `${formatCount(r.notReAdded)} left off because they unsubscribed or bounced before` : "",
      ].filter(Boolean);
      toast.success(`${formatCount(r.added)} added`, { description: extra.join(". ") || undefined });
      setText("");
      setNote("");
      setConsent(false);
      onAdded();
      onClose();
    } catch (e) {
      reportIfSessionExpired(e);
      setFailure(
        outcomeUnknown(e)
          ? `${errorMessage(e)} They may have been added: press Add again to find out. Nobody is added twice.`
          : errorMessage(e, "Couldn't add them. Try again.")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      size="md"
      title="Add subscribers"
      description="Only add people who asked to hear from you. Anyone who unsubscribed or bounced before stays off the list."
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} disabled={!canAdd} onClick={add}>
            {parsed.people.length ? `Add ${formatCount(parsed.people.length)} ${parsed.people.length === 1 ? "person" : "people"}` : "Add people"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field
          label="People"
          hint={
            tooMany
              ? undefined
              : parsed.bad.length
                ? `${formatCount(parsed.people.length)} ready. ${formatCount(parsed.bad.length)} ${parsed.bad.length === 1 ? "line isn't" : "lines aren't"} an email address and will be skipped.`
                : "One a line: an email address, with a name after a comma if you have it."
          }
          error={tooMany ? `Add up to ${formatCount(MAX)} at a time. This has ${formatCount(parsed.people.length)}.` : undefined}
        >
          {(control) => (
            <Textarea
              {...control}
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"aanya@example.com, Aanya Rao\nrohan@example.com"}
              spellCheck={false}
              className="font-mono text-[12.5px]"
            />
          )}
        </Field>
        <Field label="How did they ask?" hint="Kept with each person as the record of their consent.">
          {(control) => (
            <Input {...control} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Signed up at the Bengaluru dinner, 6 Dec" />
          )}
        </Field>
        <Checkbox
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          label="These people asked to get our emails"
          description="Adding people who didn't ask hurts delivery for everyone on the list."
        />
        <div className="min-h-5" aria-live="assertive">
          {failure && <Callout tone="danger">{failure}</Callout>}
        </div>
      </div>
    </Modal>
  );
}

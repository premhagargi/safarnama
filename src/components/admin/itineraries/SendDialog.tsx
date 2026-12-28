"use client";

/**
 * Send an itinerary to the guest. Saves what's on screen first, shows what's
 * missing if anything is, then shares the link (and emails it when email is
 * set up). Afterwards the link is right there to copy or pass on by WhatsApp.
 */
import { useEffect, useState } from "react";
import { Modal } from "@/components/admin/ui/Modal";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Checkbox, Input } from "@/components/admin/ui/Field";
import { Callout } from "@/components/admin/ui/Callout";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { Spinner } from "@/components/admin/ui/Spinner";
import { errorMessage } from "@/lib/admin/ui/errors";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { useIntentKey } from "@/lib/use-intent-key";
import type { ItineraryDetail } from "@/lib/itinerary/types";
import { itineraryApi } from "./api";

type Phase =
  | { kind: "saving" }
  | { kind: "save-failed"; message: string }
  | { kind: "issues"; detail: ItineraryDetail }
  | { kind: "ready"; detail: ItineraryDetail }
  | { kind: "sent"; detail: ItineraryDetail; link: string; emailed: boolean; triedEmail: boolean };

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "the guest";

export function SendDialog({
  open,
  onClose,
  flush,
  emailConfigured,
  onSent,
  onShowIssues,
}: {
  open: boolean;
  onClose: () => void;
  flush: () => Promise<ItineraryDetail>;
  emailConfigured: boolean;
  onSent: (it: ItineraryDetail) => void;
  onShowIssues: () => void;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "saving" });
  const [notify, setNotify] = useState(emailConfigured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intent = useIntentKey();

  // Opening always starts from what's on screen, saved.
  useEffect(() => {
    if (!open) return;
    let live = true;
    flush()
      .then((d) => live && setPhase({ kind: d.issues.length ? "issues" : "ready", detail: d }))
      .catch((e) => live && setPhase({ kind: "save-failed", message: errorMessage(e, "Your latest changes aren't saved yet.") }));
    return () => {
      live = false;
    };
  }, [open, flush]);

  const close = () => {
    if (busy) return;
    onClose();
    // Reset after the closing animation so the dialog doesn't flash its first state.
    setTimeout(() => {
      setPhase({ kind: "saving" });
      setError(null);
    }, 200);
  };

  const send = async (detail: ItineraryDetail) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const doNotify = notify && emailConfigured;
    try {
      const res = await itineraryApi.send(detail.id, doNotify, intent.keyFor({ id: detail.id, v: detail.version, doNotify }));
      intent.reset();
      onSent(res.itinerary);
      setPhase({ kind: "sent", detail: res.itinerary, link: `${window.location.origin}${res.sharePath}`, emailed: res.emailed, triedEmail: doNotify });
    } catch (e) {
      reportIfSessionExpired(e);
      setError(errorMessage(e, "Couldn't send it. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const resend = phase.kind !== "saving" && phase.kind !== "save-failed" && phase.detail.sentAt !== null;
  const name = phase.kind === "ready" || phase.kind === "sent" ? firstName(phase.detail.customerName) : "the guest";

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      title={phase.kind === "sent" ? `It's with ${name}` : resend ? "Send the update" : "Send to the guest"}
      description={
        phase.kind === "ready"
          ? resend
            ? `${name}'s link stays the same and shows this version once you send it.`
            : `${name} gets a link to read the plan, then accept it or ask for changes.`
          : undefined
      }
      footer={
        phase.kind === "sent" ? (
          <Button variant="primary" onClick={close}>
            Done
          </Button>
        ) : phase.kind === "issues" ? (
          <>
            <Button variant="ghost" onClick={close}>
              Close
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                close();
                onShowIssues();
              }}
            >
              Show me
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button variant="primary" icon="send" loading={busy} disabled={phase.kind !== "ready"} onClick={() => phase.kind === "ready" && send(phase.detail)}>
              {resend ? "Send update" : "Send"}
            </Button>
          </>
        )
      }
    >
      {phase.kind === "saving" ? (
        <p className="flex min-h-16 items-center gap-2 text-[13px] text-stone-600">
          <Spinner size={14} /> Saving your latest changes
        </p>
      ) : phase.kind === "save-failed" ? (
        <Callout tone="danger" title="Not sent">
          {phase.message} Close this, check the editor, and try again.
        </Callout>
      ) : phase.kind === "issues" ? (
        <div className="grid gap-2">
          <p className="text-[13px] text-stone-700">A few things are needed before it can go:</p>
          <ul className="grid gap-1.5">
            {phase.detail.issues.map((i) => (
              <li key={i.field} className="flex items-start gap-2 text-[13px] text-stone-800">
                <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                {i.message}
              </li>
            ))}
          </ul>
        </div>
      ) : phase.kind === "ready" ? (
        <div className="grid gap-3">
          <Checkbox
            checked={notify && emailConfigured}
            disabled={!emailConfigured || busy}
            onChange={(e) => setNotify(e.target.checked)}
            label={`Email ${name} the link`}
            description={emailConfigured ? phase.detail.customerEmail : "Email isn't set up yet, so copy the link after sending and pass it on yourself."}
          />
          <p className="h-4 text-xs font-medium text-red-700" role="alert">
            {error ?? ""}
          </p>
        </div>
      ) : (
        <SentView phase={phase} />
      )}
    </Modal>
  );
}

function SentView({ phase }: { phase: Extract<Phase, { kind: "sent" }> }) {
  const { detail, link, emailed, triedEmail } = phase;
  const digits = detail.customerPhone.replace(/\D/g, "");
  const wa = digits.length >= 10 ? `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(`Hi ${firstName(detail.customerName)}, here's your plan for ${detail.title}: ${link}`)}` : null;
  return (
    <div className="grid gap-3">
      {triedEmail &&
        (emailed ? (
          <Callout tone="success">Emailed to {detail.customerEmail}.</Callout>
        ) : (
          <Callout tone="warning" title="The email didn't go out">
            The link works. Copy it and send it yourself.
          </Callout>
        ))}
      <div className="flex items-center gap-2">
        <Input readOnly value={link} aria-label="Guest's link" onFocus={(e) => e.currentTarget.select()} className="oxd-num flex-1 text-xs" />
        <CopyButton value={link} what="Link" label="Copy" />
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={link} external variant="secondary" size="sm" icon="eye">
          Open as the guest
        </ButtonLink>
        {wa && (
          <ButtonLink href={wa} external variant="secondary" size="sm" icon="message">
            Share on WhatsApp
          </ButtonLink>
        )}
      </div>
    </div>
  );
}

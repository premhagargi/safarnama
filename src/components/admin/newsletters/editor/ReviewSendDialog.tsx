"use client";

/**
 * The last look before a newsletter goes out: who gets it, whether anything
 * would stop it, and when. Nothing sends until the final button, and that
 * button names the number of readers or the time.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Select } from "@/components/admin/ui/Field";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { Callout } from "@/components/admin/ui/Callout";
import { Icon } from "@/components/admin/ui/Icon";
import { cn } from "@/lib/admin/ui/cn";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage, outcomeUnknown } from "@/lib/admin/ui/errors";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { formatCount } from "@/lib/admin/ui/format";
import { useIntentKey } from "@/lib/use-intent-key";
import { useNow } from "@/lib/admin/ui/use-now";
import { newsletterApi } from "../api";
import { MODE_COPY, type NewsletterDetail, type ReadinessIssue } from "../types";
import { LoadingArea } from "@/components/admin/ui/Spinner";

type When = "now" | "later";

function localInputValue(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function defaultSlot(): string {
  const d = new Date(Date.now() + 24 * 3600_000);
  d.setHours(9, 0, 0, 0);
  return localInputValue(d);
}
const zoneName = () => {
  try {
    return new Intl.DateTimeFormat("en-IN", { timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? "";
  } catch {
    return "";
  }
};

export function ReviewSendDialog({
  open,
  onClose,
  newsletterId,
  audience,
  onAudience,
  flush,
  onScheduled,
  onSent,
  onShowIssues,
}: {
  open: boolean;
  onClose: () => void;
  newsletterId: string;
  audience: string;
  onAudience: (key: string) => void;
  flush: () => Promise<NewsletterDetail>;
  onScheduled: (n: NewsletterDetail) => void;
  onSent: () => void;
  onShowIssues: () => void;
}) {
  // The server's verdict, tagged with the audience it was checked for.
  const [verdict, setVerdict] = useState<{ audience: string; issues: ReadinessIssue[] } | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [when, setWhen] = useState<When>("now");
  const [slot, setSlot] = useState(defaultSlot);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const intent = useIntentKey();
  const info = useQuery({ queryKey: crmKeys.newsletterAudience(), queryFn: newsletterApi.audience, enabled: open, staleTime: 15_000 });

  // Save what's on screen, then read the server's verdict on it. The parent
  // remounts this dialog on every open, so each open starts clean.
  useEffect(() => {
    if (!open) return;
    let live = true;
    flush()
      .then((n) => {
        if (!live) return;
        setCheckError(null);
        setVerdict({ audience, issues: n.issues });
      })
      .catch((e) => live && setCheckError(errorMessage(e, "Couldn't save your latest changes.")));
    return () => {
      live = false;
    };
  }, [open, flush, audience]);

  const now = useNow();
  const checked = verdict && verdict.audience === audience ? verdict : null;
  const count = info.data?.audiences.find((a) => a.key === audience)?.count;
  const mode = info.data?.mode;
  const when_ = useMemo(() => new Date(slot), [slot]);
  const slotProblem = when === "later" && (Number.isNaN(when_.getTime()) || when_.getTime() < now + 5 * 60_000) ? "Pick a time at least five minutes from now." : null;
  const ready = checked && checked.issues.length === 0 && count !== undefined && count > 0 && !slotProblem;

  const go = async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      if (when === "now") {
        const res = await newsletterApi.send(newsletterId, intent.keyFor({ send: newsletterId }));
        intent.reset();
        toast.success(`Sending to ${formatCount(res.recipients)} ${res.recipients === 1 ? "reader" : "readers"}`);
        onSent();
      } else {
        const iso = when_.toISOString();
        const { newsletter } = await newsletterApi.schedule(newsletterId, iso, intent.keyFor({ schedule: iso }));
        intent.reset();
        toast.success("Scheduled", { description: when_.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) });
        onScheduled(newsletter);
        onClose();
      }
    } catch (e) {
      reportIfSessionExpired(e);
      setFailure(
        outcomeUnknown(e)
          ? `${errorMessage(e)} It may have gone through: press the button again to find out. It won't send twice.`
          : errorMessage(e, when === "now" ? "It didn't send. Try again." : "It wasn't scheduled. Try again.")
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmLabel =
    when === "now"
      ? count === undefined
        ? "Send now"
        : `Send to ${formatCount(count)} ${count === 1 ? "reader" : "readers"}`
      : `Schedule for ${Number.isNaN(when_.getTime()) ? "…" : when_.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      busy={busy}
      size="md"
      title="Review and send"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Keep editing
          </Button>
          <Button variant="primary" icon={when === "now" ? "send" : "calendar"} loading={busy} disabled={!ready} onClick={go}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="grid gap-5">
        {mode && mode !== "live" && (
          <Callout tone="info" title={MODE_COPY[mode].label}>
            {MODE_COPY[mode].line}
          </Callout>
        )}

        <section className="grid gap-1.5">
          <h3 className="text-xs font-medium text-stone-600">To</h3>
          <Select aria-label="Audience" value={audience} onChange={(e) => onAudience(e.target.value)} loading={info.isPending}>
            {(info.data?.audiences ?? [{ key: audience, label: "", hint: "", count: 0 }]).map((a) => (
              <option key={a.key} value={a.key}>
                {a.label}
                {info.data ? ` · ${formatCount(a.count)}` : ""}
              </option>
            ))}
          </Select>
          <p className="h-4 text-xs text-stone-500">{info.data?.audiences.find((a) => a.key === audience)?.hint ?? ""}</p>
        </section>

        <section className="grid gap-2" aria-live="polite">
          <h3 className="text-xs font-medium text-stone-600">Before it goes</h3>
          {checkError ? (
            <Callout tone="danger">{checkError}</Callout>
          ) : !checked || count === undefined ? (
            <LoadingArea label="Checking the newsletter" className="min-h-12" />
          ) : (
            <ul className="grid gap-1.5 text-[13px]">
              <Check ok={count > 0} text={count > 0 ? `${formatCount(count)} subscribed ${count === 1 ? "reader" : "readers"} in this audience` : "Nobody in this audience has subscribed yet"} />
              {checked.issues.length === 0 ? (
                <Check ok text="Subject, links and blocks are ready" />
              ) : (
                <>
                  {checked.issues.slice(0, 4).map((i, n) => (
                    <Check key={n} ok={false} text={i.message} />
                  ))}
                  {checked.issues.length > 4 && <li className="pl-6 text-xs text-stone-500">and {checked.issues.length - 4} more</li>}
                  <li className="pl-6">
                    <button type="button" onClick={onShowIssues} className="text-[13px] font-medium text-stone-900 underline underline-offset-2">
                      Show me in the letter
                    </button>
                  </li>
                </>
              )}
            </ul>
          )}
        </section>

        <section className="grid gap-2">
          <h3 className="text-xs font-medium text-stone-600">When</h3>
          <SegmentedControl
            label="When to send"
            value={when}
            onChange={setWhen}
            options={[
              { value: "now", label: "Now" },
              { value: "later", label: "Schedule" },
            ]}
          />
          <div className={cn("grid gap-1 transition-opacity duration-quick", when === "later" ? "opacity-100" : "pointer-events-none opacity-0")} aria-hidden={when !== "later"}>
            <div className="flex items-center gap-2">
              <input
                type="datetime-local"
                aria-label="Send at"
                value={slot}
                min={localInputValue(new Date(now + 5 * 60_000))}
                onChange={(e) => setSlot(e.target.value)}
                tabIndex={when === "later" ? 0 : -1}
                className="h-9 rounded-md border border-stone-200 bg-white px-2.5 text-[13px] text-stone-800 outline-none focus:border-stone-400"
              />
              <span className="text-xs text-stone-500">{zoneName()}</span>
            </div>
            <p className="h-4 text-xs text-red-700">{slotProblem ?? ""}</p>
          </div>
        </section>

        <div className="min-h-5" aria-live="assertive">
          {failure && <Callout tone="danger">{failure}</Callout>}
        </div>
      </div>
    </Modal>
  );
}

function Check({ ok, text }: { ok: boolean; text: string }) {
  return (
    <li className="flex items-start gap-2">
      <Icon name={ok ? "checkCircle" : "alert"} size={16} className={ok ? "mt-px shrink-0 text-emerald-600" : "mt-px shrink-0 text-red-600"} />
      <span className={ok ? "text-stone-700" : "text-stone-900"}>{text}</span>
    </li>
  );
}

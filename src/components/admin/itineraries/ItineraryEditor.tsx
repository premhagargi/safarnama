"use client";

/**
 * The itinerary editor. The days are the work, so they take the wide column;
 * who it's for, the price and what the guest has done sit beside them.
 * Every change saves on its own; the header says where that stands.
 */
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Field, Input, Textarea, type FieldControlProps } from "@/components/admin/ui/Field";
import { Menu } from "@/components/admin/ui/Menu";
import { Modal } from "@/components/admin/ui/Modal";
import { Banner } from "@/components/admin/ui/Banner";
import { StatusBadge } from "@/components/admin/ui/Badge";
import { SaveStatus } from "@/components/admin/ui/SaveStatus";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { cn } from "@/lib/admin/ui/cn";
import { formatRelative } from "@/lib/admin/ui/format";
import { useNow } from "@/lib/admin/ui/use-now";
import { useIntentKey } from "@/lib/use-intent-key";
import { ITINERARY_LIMITS } from "@/lib/itinerary/days";
import type { ItineraryDetail } from "@/lib/itinerary/types";
import { itineraryApi } from "./api";
import { ITINERARY_STATUS_LABEL } from "./labels";
import { ListEditor, PlanEditor } from "./PlanEditor";
import { SendDialog } from "./SendDialog";
import { priceProblem, useItineraryDoc } from "./use-itinerary-doc";

type Busy = null | "duplicate" | "archive" | "delete" | "link";
type Dialog = null | "send" | "delete" | "link";

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "The guest";

export function ItineraryEditor({ initial, emailConfigured }: { initial: ItineraryDetail; emailConfigured: boolean }) {
  const router = useRouter();
  const qc = useQueryClient();
  const now = useNow();
  const it = useItineraryDoc(initial);
  const { doc, detail } = it;
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [showIssues, setShowIssues] = useState(false);
  const intent = useIntentKey();

  const answered = detail.status === "ACCEPTED" || detail.status === "DECLINED";
  const archived = detail.status === "ARCHIVED";
  const readOnly = answered || archived || it.state === "locked";
  const shared = detail.sharePath !== null;
  const link = shared && typeof window !== "undefined" ? `${window.location.origin}${detail.sharePath}` : "";
  const issueFor = (field: string) => (showIssues ? detail.issues.find((i) => i.field === field)?.message : undefined);
  const guest = firstName(doc.customerName);

  const refreshLists = useCallback(() => void qc.invalidateQueries({ queryKey: ["admin", "itineraries"] }), [qc]);

  const duplicate = async () => {
    if (busy) return;
    setBusy("duplicate");
    try {
      await it.flush().catch(() => undefined);
      const { id } = await itineraryApi.duplicate(detail.id, intent.keyFor({ duplicate: detail.id, v: detail.version }));
      intent.reset();
      refreshLists();
      toast.success("Copy made", { description: "You're now editing the copy. It has its own link." });
      router.push(`/admin/itineraries/${id}`);
    } catch (e) {
      toastError("Couldn't make a copy", e);
      setBusy(null);
    }
  };

  const setArchived = async (value: boolean) => {
    if (busy) return;
    setBusy("archive");
    try {
      await it.flush().catch(() => undefined);
      const { itinerary } = await itineraryApi.archive(detail.id, value);
      it.replaceAll(itinerary);
      refreshLists();
      toast.success(value ? `"${doc.title || "Untitled itinerary"}" archived` : `"${doc.title || "Untitled itinerary"}" restored`);
    } catch (e) {
      toastError(value ? "Couldn't archive it" : "Couldn't restore it", e);
    } finally {
      setBusy(null);
    }
  };

  const newLink = async () => {
    if (busy) return;
    setBusy("link");
    try {
      const { itinerary } = await itineraryApi.newLink(detail.id, intent.keyFor({ link: detail.id, v: detail.version }));
      intent.reset();
      it.accept(itinerary);
      setDialog(null);
      toast.success("New link made", { description: "The old link no longer opens the plan." });
    } catch (e) {
      toastError("Couldn't make a new link", e);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy("delete");
    try {
      await itineraryApi.remove(detail.id);
      refreshLists();
      toast.success(`"${doc.title || "Untitled itinerary"}" deleted`);
      router.replace("/admin/itineraries");
    } catch (e) {
      toastError("Couldn't delete it", e);
      setBusy(null);
    }
  };

  const primary = answered ? (
    <Button variant="primary" size="sm" icon="copy" loading={busy === "duplicate"} onClick={duplicate}>
      Make a new version
    </Button>
  ) : archived ? (
    <Button variant="primary" size="sm" loading={busy === "archive"} onClick={() => setArchived(false)}>
      Restore
    </Button>
  ) : (
    <Button variant="primary" size="sm" icon="send" disabled={it.state === "conflict"} onClick={() => setDialog("send")}>
      {detail.sentAt ? "Send update" : "Send to guest"}
    </Button>
  );

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ButtonLink href="/admin/itineraries" variant="ghost" size="sm" icon="arrowLeft" aria-label="All itineraries" />
        <div className="min-w-0 flex-1 basis-56">
          <input
            aria-label="Itinerary title"
            value={doc.title}
            placeholder="Untitled itinerary"
            maxLength={ITINERARY_LIMITS.title}
            readOnly={readOnly}
            onChange={(e) => it.update({ title: e.target.value })}
            className="h-9 w-full rounded-md border border-transparent bg-transparent px-2 text-lg font-semibold tracking-tight text-stone-900 outline-none placeholder:text-stone-400 hover:border-stone-200 focus:border-stone-300 focus:bg-white read-only:hover:border-transparent"
          />
          <p className="flex items-center gap-2 px-2 text-xs text-stone-500">
            <StatusBadge status={detail.status} label={ITINERARY_STATUS_LABEL[detail.status]} />
            <span className="oxd-num">{detail.reference}</span>
          </p>
        </div>
        <SaveStatus state={it.state} error={it.error} onRetry={it.retry} />
        <div className="flex items-center gap-2">
          {shared && <CopyButton value={link} what="Guest link" label="Copy link" />}
          {primary}
          <Menu
            label="More actions"
            actions={[
              {
                key: "preview",
                label: "Open as the guest",
                icon: "eye",
                disabled: !shared,
                hint: shared ? undefined : "Send it first; drafts have no link",
                onSelect: () => window.open(link, "_blank", "noopener"),
              },
              { key: "dup", label: "Make a copy", icon: "copy", disabled: busy !== null, onSelect: duplicate },
              {
                key: "link",
                label: "Make a new link",
                icon: "link",
                disabled: !shared || busy !== null,
                hint: shared ? undefined : "Only shared plans have a link",
                onSelect: () => setDialog("link"),
              },
              archived
                ? { key: "restore", label: "Restore", icon: "archive", disabled: busy !== null, onSelect: () => setArchived(false) }
                : { key: "archive", label: "Archive", icon: "archive", disabled: busy !== null, onSelect: () => setArchived(true) },
              {
                key: "delete",
                label: "Delete",
                icon: "trash",
                tone: "danger",
                disabled: busy !== null || detail.sentAt !== null,
                hint: detail.sentAt ? "The guest has the link, so archive it instead" : undefined,
                onSelect: () => setDialog("delete"),
              },
            ]}
          />
        </div>
      </header>

      <StatusBanner detail={detail} state={it.state} guest={guest} now={now}>
        {it.state === "conflict" ? (
          <>
            <Button size="sm" variant="secondary" onClick={() => void it.loadLatest().catch((e) => toastError("Couldn't load the latest version", e))}>
              Load their version
            </Button>
            <Button size="sm" variant="primary" onClick={() => void it.keepMine().catch((e) => toastError("Couldn't save your version", e))}>
              Keep mine
            </Button>
          </>
        ) : archived ? (
          <Button size="sm" variant="secondary" loading={busy === "archive"} onClick={() => setArchived(false)}>
            Restore
          </Button>
        ) : detail.unsentChanges || detail.status === "CHANGES_REQUESTED" ? (
          <Button size="sm" variant="secondary" icon="send" onClick={() => setDialog("send")}>
            Send update
          </Button>
        ) : null}
      </StatusBanner>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid gap-4">
          <section aria-label="Note to the guest" className="rounded-xl border border-stone-200 bg-white p-3 sm:p-4">
            <label htmlFor="it-intro" className="px-2 text-[13px] font-semibold text-stone-900">
              Note to {doc.customerName ? guest : "the guest"}
            </label>
            <Textarea
              id="it-intro"
              rows={3}
              value={doc.intro}
              readOnly={readOnly}
              maxLength={ITINERARY_LIMITS.intro}
              placeholder="A few lines on why this plan suits them. It opens their page."
              onChange={(e) => it.update({ intro: e.target.value })}
              className="mt-2 resize-y"
            />
          </section>

          {showIssues && detail.issues.some((i) => i.field === "days") && (
            <p className="text-xs font-medium text-red-700">{detail.issues.find((i) => i.field === "days")?.message}</p>
          )}
          <PlanEditor plan={doc.plan} setPlan={it.setPlan} startDate={doc.startDate} readOnly={readOnly} issueFor={issueFor} />

          <div className="grid gap-4 md:grid-cols-2">
            <ListEditor label="Included" items={doc.included} onChange={(included) => it.update({ included })} readOnly={readOnly} placeholder="Breakfast every day" />
            <ListEditor label="Not included" items={doc.excluded} onChange={(excluded) => it.update({ excluded })} readOnly={readOnly} placeholder="Flights to the start" />
          </div>
        </div>

        <aside className="grid gap-4 max-lg:-order-1 lg:sticky lg:top-20">
          <Panel title="Guest">
            <Field label="Name" error={issueFor("customerName")}>
              {(c) => <Input {...c} value={doc.customerName} readOnly={readOnly} maxLength={ITINERARY_LIMITS.name} onChange={(e) => it.update({ customerName: e.target.value })} />}
            </Field>
            <Field label="Email" error={issueFor("customerEmail")}>
              {(c) => <Input {...c} type="email" value={doc.customerEmail} readOnly={readOnly} onChange={(e) => it.update({ customerEmail: e.target.value })} />}
            </Field>
            <Field label="Phone" optional>
              {(c) => (
                <Input
                  {...c}
                  type="tel"
                  inputMode="tel"
                  value={doc.customerPhone}
                  readOnly={readOnly}
                  maxLength={ITINERARY_LIMITS.phone}
                  onChange={(e) => it.update({ customerPhone: e.target.value.replace(/[^\d+\s()-]/g, "") })}
                />
              )}
            </Field>
            <div className="grid grid-cols-[5.5rem_1fr] gap-3">
              <Field label="People">
                {(c) => <CountInput control={c} value={doc.travellers} readOnly={readOnly} onChange={(travellers) => it.update({ travellers })} />}
              </Field>
              <Field label="Starts" optional>
                {(c) => <Input {...c} type="date" value={doc.startDate} readOnly={readOnly} onChange={(e) => it.update({ startDate: e.target.value })} className="oxd-num" />}
              </Field>
            </div>
          </Panel>

          <Panel title="Price">
            <Field label={`Total for ${doc.travellers === 1 ? "one person" : `all ${doc.travellers}`}`} optional error={priceProblem(doc.priceTotal)} hint="Leave empty to say the price comes on request.">
              {(c) => (
                <div className="relative">
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[13px] text-stone-500">
                    ₹
                  </span>
                  <Input {...c} inputMode="decimal" value={doc.priceTotal} readOnly={readOnly} onChange={(e) => it.update({ priceTotal: e.target.value })} className="oxd-num pl-7" />
                </div>
              )}
            </Field>
            <Field label="Price note" optional>
              {(c) => (
                <Input {...c} value={doc.priceNote} readOnly={readOnly} maxLength={ITINERARY_LIMITS.priceNote} placeholder="Twin sharing, flights extra" onChange={(e) => it.update({ priceNote: e.target.value })} />
              )}
            </Field>
            <Field label="Price holds until" optional hint="After this date the guest can't accept without a fresh quote.">
              {(c) => <Input {...c} type="date" value={doc.validUntil} readOnly={readOnly} onChange={(e) => it.update({ validUntil: e.target.value })} className="oxd-num" />}
            </Field>
          </Panel>

          {detail.sentAt && (
            <Panel title="With the guest">
              <dl className="grid gap-2 text-[13px]">
                <Row label="Sent">{formatRelative(detail.sentAt, now)}</Row>
                <Row label="Opened">
                  {detail.viewCount === 0 ? "Not yet" : `${detail.viewCount} ${detail.viewCount === 1 ? "time" : "times"}, last ${formatRelative(detail.lastViewedAt ?? detail.sentAt, now)}`}
                </Row>
                <Row label="Answer">{detail.respondedAt ? `${ITINERARY_STATUS_LABEL[detail.status]}, ${formatRelative(detail.respondedAt, now)}` : "None yet"}</Row>
              </dl>
            </Panel>
          )}
        </aside>
      </div>

      <SendDialog
        open={dialog === "send"}
        onClose={() => setDialog(null)}
        flush={it.flush}
        emailConfigured={emailConfigured}
        onSent={(updated) => {
          it.accept(updated);
          refreshLists();
        }}
        onShowIssues={() => {
          setShowIssues(true);
          const first = detail.issues[0]?.field;
          requestAnimationFrame(() => {
            const el = first?.startsWith("day:") ? document.querySelector<HTMLElement>(`[data-day-title="${first.slice(4)}"]`) : null;
            (el ?? document.querySelector<HTMLElement>("[aria-invalid=true]"))?.focus();
          });
        }}
      />
      <Modal
        open={dialog === "link"}
        onClose={() => busy !== "link" && setDialog(null)}
        size="sm"
        title="Make a new link?"
        description={`The link ${guest === "The guest" ? "the guest has" : `${guest} has`} stops working at once. Use this if it went to the wrong person, then send the new one.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)} disabled={busy === "link"}>
              Keep this link
            </Button>
            <Button variant="primary" loading={busy === "link"} onClick={newLink}>
              Make a new link
            </Button>
          </>
        }
      />
      <Modal
        open={dialog === "delete"}
        onClose={() => busy !== "delete" && setDialog(null)}
        size="sm"
        tone="danger"
        title="Delete this itinerary?"
        description={`"${doc.title || "Untitled itinerary"}" goes for good. It was never sent, so no guest has it.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)} disabled={busy === "delete"}>
              Keep it
            </Button>
            <Button variant="danger" loading={busy === "delete"} onClick={remove}>
              Delete
            </Button>
          </>
        }
      />
    </div>
  );
}

/** One notice at a time, the one that matters most. */
function StatusBanner({
  detail,
  state,
  guest,
  now,
  children,
}: {
  detail: ItineraryDetail;
  state: string;
  guest: string;
  now: number;
  children: React.ReactNode;
}) {
  const quote = detail.response ? <span className="mt-1 block whitespace-pre-line text-stone-800">“{detail.response}”</span> : null;
  const when = detail.respondedAt ? formatRelative(detail.respondedAt, now) : "";
  if (state === "conflict")
    return <Banner tone="warning" icon="alertTriangle" text="Someone else saved this itinerary while you were editing. Your latest changes aren't saved yet.">{children}</Banner>;
  if (detail.status === "ARCHIVED") return <Banner tone="info" icon="archive" text="Archived. Restore it to edit or send it.">{children}</Banner>;
  if (detail.status === "ACCEPTED")
    return <Banner tone="success" icon="checkCircle" text={<>{guest} accepted this plan {when}. Their copy stays as agreed, so it can&apos;t be edited. {quote}</>} />;
  if (detail.status === "DECLINED")
    return <Banner tone="info" icon="close" text={<>{guest} declined this plan {when}. Make a new version to try again. {quote}</>} />;
  if (detail.status === "CHANGES_REQUESTED")
    return (
      <Banner tone="warning" icon="message" text={<><span className="font-medium">{guest} asked for changes {when}.</span>{quote}</>}>
        {children}
      </Banner>
    );
  if (detail.unsentChanges)
    return (
      <Banner tone="info" icon="send" text={`${guest}'s link still shows the version you sent. Send the update when you're ready.`}>
        {children}
      </Banner>
    );
  return null;
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="grid gap-3 rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="text-[13px] font-semibold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={cn("grid grid-cols-[4.5rem_1fr] gap-2")}>
      <dt className="text-stone-500">{label}</dt>
      <dd className="oxd-num text-stone-800">{children}</dd>
    </div>
  );
}

/** A whole number that can be cleared while typing; the last good value comes back on blur. */
function CountInput({ control, value, readOnly, onChange }: { control: FieldControlProps; value: number; readOnly: boolean; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      {...control}
      inputMode="numeric"
      value={draft ?? String(value)}
      readOnly={readOnly}
      onFocus={() => setDraft(String(value))}
      onChange={(e) => {
        const t = e.target.value.replace(/\D/g, "").slice(0, 2);
        setDraft(t);
        const n = Number(t);
        if (t && n >= 1 && n <= ITINERARY_LIMITS.travellers) onChange(n);
      }}
      onBlur={() => setDraft(null)}
      className="oxd-num"
    />
  );
}

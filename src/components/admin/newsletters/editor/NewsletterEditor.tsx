"use client";

/**
 * The newsletter editor: envelope (who, subject, preview text) on top, the
 * letter itself in the middle, a live preview beside it on wide screens.
 * Every change saves on its own; the header says where that stands.
 */
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Input, Select } from "@/components/admin/ui/Field";
import { Menu } from "@/components/admin/ui/Menu";
import { Modal } from "@/components/admin/ui/Modal";
import { SegmentedControl } from "@/components/admin/ui/SegmentedControl";
import { Icon } from "@/components/admin/ui/Icon";
import { Spinner } from "@/components/admin/ui/Spinner";
import { cn } from "@/lib/admin/ui/cn";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { useIntentKey } from "@/lib/use-intent-key";
import type { NewsletterBlock } from "@/lib/newsletter/blocks";
import { newsletterApi, uploadApi } from "../api";
import type { NewsletterDetail, SendMode } from "../types";
import { Canvas } from "./Canvas";
import { ImagePicker, type PickedImage } from "./ImagePicker";
import { PreviewPane } from "./PreviewPane";
import { TestSendDialog } from "./TestSendDialog";
import { ReviewSendDialog } from "./ReviewSendDialog";
import { insertAt } from "./fields";
import { useNewsletterDoc, type SaveState } from "./use-newsletter-doc";

type Pane = "write" | "preview";
type Dialog = null | "test" | "review" | "delete";

const fmtWhen = (iso: string) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function NewsletterEditor({ initial, mode }: { initial: NewsletterDetail; mode: SendMode }) {
  const router = useRouter();
  const qc = useQueryClient();
  const nd = useNewsletterDoc(initial);
  const { doc, detail } = nd;
  const [pane, setPane] = useState<Pane>("write");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [showIssues, setShowIssues] = useState(false);
  const [reviewRound, setReviewRound] = useState(0);
  const [busy, setBusy] = useState<null | "duplicate" | "archive" | "delete" | "unschedule">(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const intent = useIntentKey();

  const library = useQuery({ queryKey: crmKeys.uploads("newsletter", 1), queryFn: () => uploadApi.library("newsletter", 1), staleTime: 60_000 });
  const uploadsReady = library.data?.configured ?? false;
  const archived = detail.status === "ARCHIVED";
  const scheduled = detail.status === "SCHEDULED";
  const readOnly = archived || nd.state === "locked";
  const issues = showIssues ? detail.issues : [];
  const envelopeIssue = (field: string) => (showIssues ? detail.issues.find((i) => !i.blockId && i.field === field)?.message : undefined);

  const refreshLists = useCallback(() => void qc.invalidateQueries({ queryKey: crmKeys.newsletters({}).slice(0, 2) }), [qc]);

  const insertFirstName = () => {
    const el = subjectRef.current;
    if (!el) return;
    const r = insertAt(el as unknown as HTMLTextAreaElement, "{{first_name}}");
    nd.update(() => ({ subject: r.value }));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.start, r.end);
    });
  };

  const onPick = (img: PickedImage) => {
    const id = pickFor;
    if (!id) return;
    nd.setBlocks((bs) => bs.map((b) => (b.id === id && b.type === "image" ? ({ ...b, src: img.src, alt: b.alt || img.alt } as NewsletterBlock) : b)));
  };

  const duplicate = async () => {
    setBusy("duplicate");
    try {
      await nd.flush();
      const { id } = await newsletterApi.duplicate(detail.id, intent.keyFor({ duplicate: detail.id, v: detail.version }));
      intent.reset();
      refreshLists();
      toast.success("Copy made", { description: "You're now editing the copy." });
      router.push(`/admin/newsletters/${id}`);
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't make a copy."));
    } finally {
      setBusy(null);
    }
  };

  const setArchived = async (value: boolean) => {
    setBusy("archive");
    try {
      await nd.flush().catch(() => undefined);
      const { newsletter } = await newsletterApi.archive(detail.id, value);
      nd.accept(newsletter);
      refreshLists();
      toast.success(value ? "Archived" : "Back in drafts");
    } catch (e) {
      toast.error(errorMessage(e, value ? "Couldn't archive it." : "Couldn't restore it."));
    } finally {
      setBusy(null);
    }
  };

  const unschedule = async () => {
    setBusy("unschedule");
    try {
      const { newsletter } = await newsletterApi.schedule(detail.id, null, intent.keyFor({ unschedule: detail.id, at: detail.scheduledAt }));
      intent.reset();
      nd.accept(newsletter);
      refreshLists();
      toast.success("Unscheduled", { description: "It's a draft again. Nothing was sent." });
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't unschedule it."));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("delete");
    try {
      await newsletterApi.remove(detail.id);
      refreshLists();
      toast.success("Draft deleted");
      router.replace("/admin/newsletters");
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't delete it."));
      setBusy(null);
    }
  };

  const openReview = () => {
    setShowIssues(true);
    setReviewRound((n) => n + 1);
    setDialog("review");
  };
  const openTest = () => {
    setShowIssues(true);
    setDialog("test");
  };

  return (
    <div className="grid gap-5">
      {/* Header: name, save state, actions */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ButtonLink href="/admin/newsletters" variant="ghost" size="sm" icon="arrowLeft" aria-label="All newsletters" />
        <input
          aria-label="Newsletter name"
          value={doc.name}
          placeholder="Untitled newsletter"
          maxLength={120}
          readOnly={readOnly}
          onChange={(e) => nd.update(() => ({ name: e.target.value }))}
          className="h-9 min-w-0 flex-1 basis-48 rounded-md border border-transparent bg-transparent px-2 text-lg font-semibold tracking-tight text-stone-900 outline-none placeholder:text-stone-400 hover:border-stone-200 focus:border-stone-300 focus:bg-white"
        />
        <SaveStatus state={nd.state} onRetry={nd.retry} />
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" icon="send" onClick={openTest} disabled={readOnly}>
            Send a test
          </Button>
          <Button variant="primary" size="sm" onClick={openReview} disabled={readOnly}>
            {scheduled ? "Change send time" : "Review and send"}
          </Button>
          <Menu
            label="More actions"
            actions={[
              { key: "dup", label: "Make a copy", icon: "copy", disabled: busy !== null, onSelect: duplicate },
              archived
                ? { key: "restore", label: "Move back to drafts", icon: "archive", disabled: busy !== null, onSelect: () => setArchived(false) }
                : {
                    key: "archive",
                    label: "Archive",
                    icon: "archive",
                    disabled: busy !== null || scheduled,
                    hint: scheduled ? "Unschedule it first" : undefined,
                    onSelect: () => setArchived(true),
                  },
              {
                key: "delete",
                label: "Delete draft",
                icon: "trash",
                tone: "danger",
                disabled: busy !== null || detail.status !== "DRAFT",
                hint: scheduled ? "Unschedule it first" : detail.status !== "DRAFT" ? "Only drafts can be deleted" : undefined,
                onSelect: () => setDialog("delete"),
              },
            ]}
          />
        </div>
      </header>

      {/* Banners: one at a time, the most important first */}
      {nd.state === "conflict" ? (
        <Banner tone="warning" icon="alertTriangle" text="Someone else saved this newsletter while you were editing. Your latest changes aren't saved yet.">
          <Button size="sm" variant="secondary" onClick={() => void nd.loadLatest().catch((e) => toast.error(errorMessage(e, "Couldn't load it.")))}>
            Load their version
          </Button>
          <Button size="sm" variant="primary" onClick={() => void nd.keepMine().catch((e) => toast.error(errorMessage(e, "Couldn't save.")))}>
            Keep mine
          </Button>
        </Banner>
      ) : nd.state === "locked" ? (
        <Banner tone="info" icon="lock" text="This newsletter has started sending, so it can't be changed any more.">
          <Button size="sm" variant="secondary" onClick={() => void qc.invalidateQueries({ queryKey: crmKeys.newsletter(detail.id) })}>
            See the report
          </Button>
        </Banner>
      ) : archived ? (
        <Banner tone="info" icon="archive" text="Archived. Move it back to drafts to edit or send it.">
          <Button size="sm" variant="secondary" loading={busy === "archive"} onClick={() => setArchived(false)}>
            Move back to drafts
          </Button>
        </Banner>
      ) : scheduled && detail.scheduledAt ? (
        <Banner tone="info" icon="calendar" text={`Scheduled for ${fmtWhen(detail.scheduledAt)}. Changes you make now go out with it.`}>
          <Button size="sm" variant="secondary" loading={busy === "unschedule"} onClick={unschedule}>
            Unschedule
          </Button>
        </Banner>
      ) : null}

      {/* Phones: write or look */}
      <div className="lg:hidden">
        <SegmentedControl
          label="Editor view"
          value={pane}
          onChange={setPane}
          options={[
            { value: "write", label: "Write" },
            { value: "preview", label: "Preview" },
          ]}
        />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
        <div className={cn("grid gap-4", pane === "preview" && "max-lg:hidden")}>
          {/* Envelope */}
          <section aria-label="Envelope" className="grid gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-[8rem_1fr] sm:items-start sm:gap-x-4">
            <label htmlFor="nl-audience" className="text-[13px] font-medium text-stone-600 sm:pt-2">
              To
            </label>
            <AudienceSelect value={doc.audience} disabled={readOnly} onChange={(audience) => nd.update(() => ({ audience }))} />

            <label htmlFor="nl-subject" className="text-[13px] font-medium text-stone-600 sm:pt-2">
              Subject
            </label>
            <div className="grid gap-1">
              <div className="flex gap-2">
                <Input
                  id="nl-subject"
                  ref={subjectRef}
                  value={doc.subject}
                  maxLength={150}
                  readOnly={readOnly}
                  placeholder="What's in it for them, in a few words"
                  aria-invalid={Boolean(envelopeIssue("subject")) || undefined}
                  onChange={(e) => nd.update(() => ({ subject: e.target.value }))}
                  className="flex-1"
                />
                <Button variant="ghost" size="sm" icon="user" onClick={insertFirstName} disabled={readOnly} aria-label="Insert the reader's first name" className="mt-0.5" />
              </div>
              <p className="flex h-4 justify-between text-xs">
                <span className="text-red-700">{envelopeIssue("subject") ?? ""}</span>
                <span className={cn("tabular-nums", doc.subject.length > 60 ? "text-amber-700" : "text-stone-400")}>{doc.subject.length > 45 ? `${doc.subject.length}/60` : ""}</span>
              </p>
            </div>

            <label htmlFor="nl-preheader" className="text-[13px] font-medium text-stone-600 sm:pt-2">
              Preview text
            </label>
            <div className="grid gap-1">
              <Input
                id="nl-preheader"
                value={doc.preheader}
                maxLength={200}
                readOnly={readOnly}
                placeholder="The line inboxes show after the subject"
                onChange={(e) => nd.update(() => ({ preheader: e.target.value }))}
              />
            </div>
          </section>

          {/* The letter */}
          <div className="rounded-xl border border-stone-200 bg-white px-3 py-6 sm:px-8 sm:py-10">
            <div className="mx-auto max-w-[37.5rem]">
              <Canvas
                blocks={doc.blocks}
                setBlocks={nd.setBlocks}
                onPickImage={setPickFor}
                uploadsReady={uploadsReady}
                issues={issues}
                readOnly={readOnly}
              />
            </div>
          </div>
        </div>

        <div className={cn("lg:sticky lg:top-20", pane === "write" && "max-lg:hidden")}>
          <PreviewPane doc={doc} frameClassName="h-[min(72svh,44rem)]" />
        </div>
      </div>

      <ImagePicker open={pickFor !== null} onClose={() => setPickFor(null)} onPick={onPick} uploadsReady={uploadsReady} />
      <TestSendDialog open={dialog === "test"} onClose={() => setDialog(null)} newsletterId={detail.id} flush={nd.flush} mode={mode} />
      <ReviewSendDialog
        key={reviewRound}
        open={dialog === "review"}
        onClose={() => setDialog(null)}
        newsletterId={detail.id}
        audience={doc.audience}
        onAudience={(audience) => nd.update(() => ({ audience }))}
        flush={nd.flush}
        onScheduled={(n) => {
          nd.accept(n);
          refreshLists();
        }}
        onSent={() => {
          refreshLists();
          setDialog(null);
          void qc.invalidateQueries({ queryKey: crmKeys.newsletter(detail.id) });
        }}
        onShowIssues={() => {
          setDialog(null);
          setPane("write");
          const first = detail.issues.find((i) => i.blockId);
          if (first) requestAnimationFrame(() => document.querySelector(`[data-block-id="${first.blockId}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
          else subjectRef.current?.focus();
        }}
      />
      <Modal
        open={dialog === "delete"}
        onClose={() => busy !== "delete" && setDialog(null)}
        size="sm"
        tone="danger"
        title="Delete this draft?"
        description={`"${doc.name || "Untitled newsletter"}" goes for good. Photos you uploaded stay in your library.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)} disabled={busy === "delete"}>
              Keep it
            </Button>
            <Button variant="danger" loading={busy === "delete"} onClick={remove}>
              Delete draft
            </Button>
          </>
        }
      />
    </div>
  );
}

function AudienceSelect({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const info = useQuery({ queryKey: crmKeys.newsletterAudience(), queryFn: newsletterApi.audience, staleTime: 30_000 });
  const current = info.data?.audiences.find((a) => a.key === value);
  return (
    <div className="grid gap-1">
      <Select id="nl-audience" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {(info.data?.audiences ?? [{ key: value, label: "Loading…", hint: "", count: 0 }]).map((a) => (
          <option key={a.key} value={a.key}>
            {a.label}
          </option>
        ))}
      </Select>
      <p className="h-4 truncate text-xs text-stone-500">
        {info.isError ? "Couldn't load audience sizes." : current ? `${current.count.toLocaleString("en-IN")} subscribed · ${current.hint}` : ""}
      </p>
    </div>
  );
}

const SAVE_COPY: Record<SaveState, string> = {
  saved: "Saved",
  pending: "Editing",
  saving: "Saving",
  error: "Not saved",
  conflict: "Not saved",
  locked: "Locked",
};

/** Fixed width so the header never moves as the state changes. */
function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  return (
    <span className="inline-flex w-[6.5rem] items-center justify-end gap-1.5 text-xs text-stone-500" aria-live="polite">
      {state === "saving" ? (
        <Spinner size={12} />
      ) : state === "saved" ? (
        <Icon name="check" size={13} className="oxd-pop-in text-emerald-600" />
      ) : state === "error" ? (
        <Icon name="alert" size={13} className="text-red-600" />
      ) : null}
      {state === "error" ? (
        <button type="button" onClick={onRetry} className="font-medium text-red-700 underline underline-offset-2">
          Retry save
        </button>
      ) : (
        <span>{SAVE_COPY[state]}</span>
      )}
    </span>
  );
}

function Banner({ tone, icon, text, children }: { tone: "info" | "warning"; icon: "alertTriangle" | "lock" | "archive" | "calendar"; text: string; children?: React.ReactNode }) {
  return (
    <div
      role={tone === "warning" ? "alert" : "status"}
      className={cn(
        "oxd-fade-in flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3.5 py-2.5 text-[13px]",
        tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-950" : "border-stone-200 bg-stone-50 text-stone-700"
      )}
    >
      <Icon name={icon} size={16} className={tone === "warning" ? "text-amber-600" : "text-stone-500"} />
      <p className="min-w-0 flex-1">{text}</p>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

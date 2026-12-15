"use client";

/**
 * In-place editors for each block. They are styled like the email itself
 * (same type scale, same 520-wide column), so what you type is what readers
 * see; the live preview beside them shows the exact HTML.
 */
import { useMemo, useState, type DragEvent, type RefObject } from "react";
import { cn } from "@/lib/admin/ui/cn";
import { allTrips, nextDeparture, priceFrom } from "@/data/queries";
import { thumb } from "@/data/media";
import { LIMITS, type ButtonBlock, type HeadingBlock, type ImageBlock, type NewsletterBlock, type TextBlock, type TripBlock } from "@/lib/newsletter/blocks";
import { useImageUpload } from "@/lib/storage/use-image-upload";
import { Icon } from "@/components/admin/ui/Icon";
import { Button } from "@/components/admin/ui/Button";
import { AutoTextarea, LinkInput } from "./fields";

export const SERIF = "'Cormorant Garamond', 'Cormorant', Georgia, 'Times New Roman', serif";

type EditorProps<B extends NewsletterBlock> = {
  block: B;
  onChange: (patch: Partial<B>) => void;
  textRef?: RefObject<HTMLTextAreaElement | null>;
};

export function HeadingEditor({ block, onChange, textRef }: EditorProps<HeadingBlock>) {
  return (
    <AutoTextarea
      ref={textRef}
      aria-label={block.size === "large" ? "Large heading" : "Small heading"}
      value={block.text}
      maxLength={LIMITS.heading}
      placeholder="Heading"
      onChange={(e) => onChange({ text: e.target.value.replace(/\n/g, " ") })}
      onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      style={{ fontFamily: SERIF }}
      className={cn(
        "text-stone-900",
        block.size === "large" ? "text-[30px] leading-[1.2] tracking-[-0.01em]" : "text-[22px] font-medium leading-[1.28]"
      )}
    />
  );
}

export function TextEditor({ block, onChange, textRef }: EditorProps<TextBlock>) {
  return (
    <AutoTextarea
      ref={textRef}
      aria-label="Paragraph"
      value={block.text}
      maxLength={LIMITS.text}
      placeholder="Write something. Select words and use B, I or the link button."
      onChange={(e) => onChange({ text: e.target.value })}
      className="text-[15px] leading-[1.7] text-stone-700"
    />
  );
}

export function DividerEditor() {
  return (
    <div className="py-3" aria-label="Divider" role="img">
      <div className="h-px bg-stone-300" />
    </div>
  );
}

/* ── Image ───────────────────────────────────────────────────────────── */

export function ImageEditor({
  block,
  onChange,
  onPick,
  uploadsReady,
}: EditorProps<ImageBlock> & { onPick: () => void; uploadsReady: boolean }) {
  const upload = useImageUpload("newsletter", (asset) => onChange({ src: asset.url, alt: block.alt || altFromName(asset.name) }));
  const [dropping, setDropping] = useState(false);
  const [details, setDetails] = useState(Boolean(block.href || block.alt));
  const s = upload.state;
  const busy = s.phase === "preparing" || s.phase === "uploading" || s.phase === "finishing";
  const shownSrc = busy ? s.preview : block.src;

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDropping(false);
    const file = e.dataTransfer.files?.[0];
    if (file && uploadsReady) upload.start(file);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          if (!uploadsReady) return;
          e.preventDefault();
          setDropping(true);
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={onDrop}
        className={cn(
          "group/img relative aspect-[3/2] w-full overflow-hidden rounded-md",
          shownSrc ? "bg-stone-100" : "border border-dashed border-stone-300 bg-stone-50",
          dropping && "border-stone-900 bg-stone-100"
        )}
      >
        {shownSrc ? (
          // eslint-disable-next-line @next/next/no-img-element -- arbitrary CDN and site URLs; sized by the fixed box
          <img src={shownSrc} alt={block.alt} className={cn("h-full w-full object-contain transition-opacity duration-quick", busy && "opacity-60")} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <Icon name="photos" size={28} className="text-stone-400" />
            <p className="text-[13px] text-stone-600">{uploadsReady ? "Drop a photo here, or" : "Add a photo from the site or a link"}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" variant="primary" icon="photos" onClick={onPick}>
                Choose photo
              </Button>
            </div>
          </div>
        )}

        {busy && (
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-white/90 px-3 py-2" aria-live="polite">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-stone-900 transition-[width] duration-quick"
                style={{ width: `${Math.round((s.phase === "uploading" ? s.progress : s.phase === "finishing" ? 1 : 0.02) * 100)}%` }}
              />
            </div>
            <span className="oxd-num w-20 text-right text-xs text-stone-600">
              {s.phase === "uploading" ? `${Math.round(s.progress * 100)}%` : s.phase === "finishing" ? "Checking" : "Starting"}
            </span>
            <Button size="sm" variant="ghost" onClick={upload.cancel}>
              Cancel
            </Button>
          </div>
        )}

        {s.phase === "error" && (
          <div role="alert" className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-red-50 px-3 py-2 text-xs text-red-800">
            <Icon name="alert" size={14} className="shrink-0" />
            <span className="min-w-0 flex-1">{s.message}</span>
            {s.canRetry && (
              <Button size="sm" variant="secondary" onClick={upload.retry}>
                Try again
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={upload.reset}>
              Dismiss
            </Button>
          </div>
        )}

        {block.src && !busy && s.phase !== "error" && (
          <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition-opacity duration-quick focus-within:opacity-100 group-hover/img:opacity-100">
            <Button size="sm" variant="secondary" icon="photos" onClick={onPick}>
              Replace
            </Button>
            <Button size="sm" variant="secondary" icon="trash" aria-label="Remove photo" onClick={() => onChange({ src: "" })} />
          </div>
        )}
      </div>

      <AutoTextarea
        aria-label="Caption"
        value={block.caption}
        maxLength={LIMITS.caption}
        placeholder="Caption (optional)"
        onChange={(e) => onChange({ caption: e.target.value.replace(/\n/g, " ") })}
        className="mt-2 text-[12px] leading-[1.5] text-stone-500"
      />

      {details ? (
        <div className="mt-2 grid gap-x-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-stone-600">Describe the photo</span>
            <input
              value={block.alt}
              maxLength={LIMITS.alt}
              onChange={(e) => onChange({ alt: e.target.value })}
              placeholder="For screen readers and blocked images"
              className="h-8 w-full rounded-md border border-stone-200 bg-white px-2.5 text-[13px] outline-none placeholder:text-stone-400 focus:border-stone-400"
            />
          </label>
          <div>
            <span className="mb-1 block text-[11px] font-medium text-stone-600">Opens when tapped</span>
            <LinkInput label="Photo link" value={block.href} onCommit={(href) => onChange({ href })} />
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setDetails(true)} className="mt-1 text-xs font-medium text-stone-600 underline-offset-2 hover:underline">
          Add a description and link
        </button>
      )}
    </div>
  );
}

function altFromName(name: string | null): string {
  if (!name) return "";
  return name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").replace(/\b(img|dsc|photo)\s*\d+\b/gi, "").trim().slice(0, 120);
}

/* ── Button ──────────────────────────────────────────────────────────── */

export function ButtonEditor({ block, onChange }: EditorProps<ButtonBlock>) {
  return (
    <div className={cn("flex flex-col gap-2", block.align === "center" ? "items-center" : "items-start")}>
      <span
        className={cn(
          "inline-flex h-11 max-w-full items-center rounded-full px-6 text-[14px] font-semibold",
          block.tone === "solid" ? "bg-[#c42746] text-on-brand" : "border-[1.5px] border-[#c42746] text-[#a51f3a]"
        )}
      >
        <input
          aria-label="Button label"
          value={block.label}
          maxLength={LIMITS.label}
          placeholder="Button label"
          size={Math.max(8, block.label.length + 1)}
          onChange={(e) => onChange({ label: e.target.value })}
          className={cn(
            "max-w-full bg-transparent text-center outline-none",
            block.tone === "solid" ? "placeholder:text-on-brand/60" : "placeholder:text-[#c42746]/50"
          )}
        />
      </span>
      <LinkInput label="Button link" value={block.href} onCommit={(href) => onChange({ href })} className="w-full max-w-sm" />
    </div>
  );
}

/* ── Trip card ───────────────────────────────────────────────────────── */

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const shortDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export function TripEditor({ block, onChange }: EditorProps<TripBlock>) {
  const trips = useMemo(() => allTrips(), []);
  const trip = trips.find((t) => t.slug === block.slug);
  const next = trip ? nextDeparture(trip) : null;
  const photo = trip ? thumb(trip.destination, "landscape", 640) : null;

  return (
    <div className="grid gap-2">
      <select
        aria-label="Trip"
        value={block.slug}
        onChange={(e) => onChange({ slug: e.target.value })}
        className="h-9 w-full cursor-pointer rounded-md border border-stone-200 bg-white px-2.5 text-[13px] text-stone-800 outline-none focus:border-stone-400"
      >
        <option value="">Choose a trip…</option>
        {trips.map((t) => (
          <option key={t.slug} value={t.slug}>
            {t.name}
          </option>
        ))}
      </select>
      <div className="flex gap-3 rounded-lg border border-stone-200 bg-white p-2.5">
        <div className="h-16 w-24 shrink-0 overflow-hidden rounded bg-stone-100">
          {/* eslint-disable-next-line @next/next/no-img-element -- local optimised thumbnail */}
          {photo && <img src={photo} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="min-w-0 py-0.5">
          <p className="truncate text-[15px] text-stone-900" style={{ fontFamily: SERIF }}>
            {trip ? trip.name : "No trip chosen"}
          </p>
          <p className="oxd-num mt-0.5 truncate text-xs text-stone-500">
            {trip ? `From ${inr(priceFrom(trip))}${next ? ` · next ${shortDate(next.departure.start)}` : " · no dates open"}` : "The card shows the photo, price and next date."}
          </p>
        </div>
      </div>
      <AutoTextarea
        aria-label="Note under the trip"
        value={block.note}
        maxLength={LIMITS.note}
        placeholder={trip ? `A line about it. Empty uses: “${trip.subline}”` : "A line about it (optional)"}
        onChange={(e) => onChange({ note: e.target.value })}
        className="text-[14px] leading-[1.6] text-stone-700"
      />
    </div>
  );
}

"use client";

/** Where a newsletter photo comes from: an upload, an earlier upload, the site's own photography, or a link. */
import { useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/admin/ui/Modal";
import { Button } from "@/components/admin/ui/Button";
import { Tabs, TabPanel } from "@/components/admin/ui/Tabs";
import { Callout } from "@/components/admin/ui/Callout";
import { Icon } from "@/components/admin/ui/Icon";
import { cn } from "@/lib/admin/ui/cn";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { MEDIA, thumb } from "@/data/media";
import { isSafeImage } from "@/lib/newsletter/blocks";
import { useImageUpload } from "@/lib/storage/use-image-upload";
import { uploadApi } from "../api";
import { LinkInput } from "./fields";
import { LoadingArea } from "@/components/admin/ui/Spinner";

export type PickedImage = { src: string; alt: string };
type Tab = "upload" | "library" | "site" | "link";

export function ImagePicker({ open, onClose, onPick, uploadsReady }: { open: boolean; onClose: () => void; onPick: (img: PickedImage) => void; uploadsReady: boolean }) {
  const [tab, setTab] = useState<Tab>(uploadsReady ? "upload" : "site");
  const pick = (img: PickedImage) => {
    onPick(img);
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} size="lg" title="Choose a photo" description="Wide photos work best. They show 520 pixels wide in most inboxes.">
      <Tabs
        idBase="nl-img"
        label="Photo source"
        value={tab}
        onChange={setTab}
        items={[
          { value: "upload", label: "Upload" },
          { value: "library", label: "Your uploads" },
          { value: "site", label: "Site photos" },
          { value: "link", label: "Link" },
        ]}
      />
      <div className="min-h-[22rem]">
        <TabPanel idBase="nl-img" value={tab}>
          {tab === "upload" && <UploadPane ready={uploadsReady} onPick={pick} />}
          {tab === "library" && <LibraryPane ready={uploadsReady} onPick={pick} />}
          {tab === "site" && <SitePane onPick={pick} />}
          {tab === "link" && <LinkPane onPick={pick} />}
        </TabPanel>
      </div>
    </Modal>
  );
}

function NotSetUp() {
  return (
    <Callout tone="info" title="Uploads aren't switched on yet">
      They start working once the Cloudflare R2 keys are added in Vercel. Until then, pick a site photo or paste a link.
    </Callout>
  );
}

function UploadPane({ ready, onPick }: { ready: boolean; onPick: (img: PickedImage) => void }) {
  const qc = useQueryClient();
  const [over, setOver] = useState(false);
  const upload = useImageUpload("newsletter", (asset) => {
    void qc.invalidateQueries({ queryKey: ["admin", "uploads"] });
    onPick({ src: asset.url, alt: "" });
  });
  if (!ready) return <NotSetUp />;
  const s = upload.state;
  const busy = s.phase === "preparing" || s.phase === "uploading" || s.phase === "finishing";
  const progress = s.phase === "uploading" ? s.progress : s.phase === "finishing" ? 1 : 0;

  return (
    <div className="grid gap-3">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) upload.start(f);
        }}
        className={cn(
          "relative flex h-64 cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border border-dashed text-center transition-colors",
          over ? "border-stone-900 bg-stone-100" : "border-stone-300 bg-stone-50 hover:bg-stone-100"
        )}
      >
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload.start(f);
            e.target.value = "";
          }}
        />
        {busy ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the file being uploaded */}
            <img src={s.preview} alt="" className="absolute inset-0 h-full w-full object-contain opacity-40" />
            <span className="relative text-[13px] font-medium text-stone-800">{s.phase === "finishing" ? "Checking the upload" : `Uploading ${Math.round(progress * 100)}%`}</span>
          </>
        ) : (
          <>
            <Icon name="upload" size={24} className="text-stone-500" />
            <span className="text-[13px] font-medium text-stone-800">Drop a photo, or click to choose one</span>
            <span className="text-xs text-stone-500">JPG, PNG, WebP or GIF, up to 5 MB</span>
          </>
        )}
      </label>
      <div className="flex min-h-9 items-center gap-3" aria-live="polite">
        {busy && (
          <>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-stone-200">
              <div className="h-full rounded-full bg-stone-900 transition-[width] duration-quick" style={{ width: `${Math.max(2, progress * 100)}%` }} />
            </div>
            <Button size="sm" variant="ghost" onClick={upload.cancel}>
              Cancel
            </Button>
          </>
        )}
        {s.phase === "error" && (
          <>
            <p role="alert" className="flex-1 text-[13px] text-red-700">
              {s.message}
            </p>
            {s.canRetry && (
              <Button size="sm" onClick={upload.retry}>
                Try again
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function LibraryPane({ ready, onPick }: { ready: boolean; onPick: (img: PickedImage) => void }) {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: crmKeys.uploads("newsletter", page), queryFn: () => uploadApi.library("newsletter", page), placeholderData: keepPreviousData });
  if (!ready && q.data && q.data.items.length === 0) return <NotSetUp />;
  const failed = q.error ? (
    <Callout tone="danger" title={q.data ? "Couldn't load that page of uploads" : "Couldn't load your uploads"}>
      {errorMessage(q.error)}{" "}
      <button type="button" className="font-medium underline disabled:opacity-60" disabled={q.isFetching} onClick={() => q.refetch()}>
        {q.isFetching ? "Trying…" : "Try again"}
      </button>
    </Callout>
  ) : null;
  if (failed && !q.data) return failed;
  const items = q.data?.items;
  return (
    <div className="grid gap-3">
      {failed}
      {!items ? (
        <LoadingArea label="Loading your photos" className="min-h-48" />
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {items.map((a) => (
            <PhotoTile key={a.id} src={a.url} label={a.name ?? "Uploaded photo"} onClick={() => onPick({ src: a.url, alt: "" })} />
          ))}
        </div>
      )}
      {items && items.length === 0 && <p className="py-10 text-center text-[13px] text-stone-500">Photos you upload show here so you can use them again.</p>}
      {q.data && q.data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <span className="oxd-num text-xs text-stone-500">
            Page {q.data.pagination.page} of {q.data.pagination.totalPages}
          </span>
          <Button size="sm" icon="chevronLeft" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} />
          <Button size="sm" icon="chevronRight" aria-label="Next page" disabled={page >= q.data.pagination.totalPages} onClick={() => setPage((p) => p + 1)} />
        </div>
      )}
    </div>
  );
}

function SitePane({ onPick }: { onPick: (img: PickedImage) => void }) {
  const photos = useMemo(() => {
    const out: Array<{ key: string; preview: string; src: string; alt: string }> = [];
    for (const [slug, m] of Object.entries(MEDIA)) {
      const preview = thumb(slug, "landscape", 640);
      const full = thumb(slug, "landscape", 1280) ?? m.hero;
      if (preview && full) out.push({ key: slug, preview, src: full, alt: m.alt.hero });
      m.gallery.forEach((g, i) => {
        const p = typeof g === "string" ? { src: g, alt: "" } : g;
        if (isSafeImage(p.src)) out.push({ key: `${slug}-${i}`, preview: p.src.replace(/w=\d+/, "w=480"), src: p.src, alt: p.alt });
      });
    }
    return out;
  }, []);
  return (
    <div className="grid max-h-[26rem] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
      {photos.map((p) => (
        <PhotoTile key={p.key} src={p.preview} label={p.alt || "Site photo"} onClick={() => onPick({ src: p.src, alt: p.alt })} />
      ))}
    </div>
  );
}

function LinkPane({ onPick }: { onPick: (img: PickedImage) => void }) {
  const [src, setSrc] = useState("");
  const [broken, setBroken] = useState(false);
  return (
    <div className="grid gap-3">
      <div>
        <span className="mb-1 block text-xs font-medium text-stone-700">Image link</span>
        <LinkInput
          label="Image link"
          value={src}
          check={isSafeImage}
          message="Use an image link that starts with https://"
          placeholder="https://"
          onCommit={(v) => {
            setBroken(false);
            setSrc(v);
          }}
        />
      </div>
      <div className="grid aspect-[3/2] max-h-64 place-items-center overflow-hidden rounded-xl bg-stone-100">
        {src && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element -- previewing an arbitrary link
          <img src={src} alt="" onError={() => setBroken(true)} className="h-full w-full object-contain" />
        ) : (
          <span className="text-[13px] text-stone-500">{broken ? "That link didn't load as an image." : "The photo shows here."}</span>
        )}
      </div>
      <div className="flex justify-end">
        <Button variant="primary" disabled={!src || broken} onClick={() => onPick({ src, alt: "" })}>
          Use this photo
        </Button>
      </div>
    </div>
  );
}

function PhotoTile({ src, label, onClick }: { src: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Use: ${label}`}
      className="group relative aspect-[3/2] overflow-hidden rounded-lg bg-stone-100 outline-none ring-stone-900 ring-offset-2 focus-visible:ring-2"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- picker thumbnails */}
      <img src={src} alt="" loading="lazy" className="h-full w-full object-cover transition-opacity duration-quick group-hover:opacity-85" />
    </button>
  );
}

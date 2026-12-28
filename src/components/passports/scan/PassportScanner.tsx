"use client";
/**
 * Reads a passport's photo page with the camera or from a photo, inside the guest's own browser. It only fills in the
 * form: the guest checks every line there, and saving works as it always has.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Problem, View } from "@passport/core";
import { Spinner } from "@/components/ui/Spinner";
import { Engine, EngineError } from "@/lib/passport-scan/engine";
import { readUpload, Unreadable, type Scan } from "@/lib/passport-scan/page-reader";
import { useScanner } from "@/lib/passport-scan/use-scanner";
import { Corners, PAGE, type CornersHandle, type Window } from "./Corners";
import { Privacy, Shell } from "./Shell";
import { useUrl } from "./useUrl";
import * as words from "./words";

export type ScanStart = { kind: "camera" } | { kind: "file"; file: File };
type Props = {
  start: ScanStart;
  /** First name of the traveller, for "Asha’s passport". */
  traveller?: string;
  today: string;
  /** What happens to the picture, in a few words. */
  promise: string;
  onDone(scan: Scan): void;
  onClose(): void;
};

export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";
/** Long enough to read "Got it" and put the passport down. */
const GOT_MS = 1500;

export function PassportScanner({ start, ...props }: Props) {
  const [source, setSource] = useState(start);
  const pick = useCallback((file: File) => setSource({ kind: "file", file }), []);
  return source.kind === "camera" ? <CameraScan {...props} onPick={pick} /> : <PhotoScan key={`${source.file.name}${source.file.size}${source.file.lastModified}`} {...props} file={source.file} onPick={pick} />;
}

type Inner = Omit<Props, "start"> & { onPick(file: File): void };

function useHandOver(scan: Scan | null, onDone: (s: Scan) => void) {
  useEffect(() => {
    if (!scan) return;
    const t = window.setTimeout(() => onDone(scan), GOT_MS);
    return () => window.clearTimeout(t);
  }, [scan, onDone]);
}

function CameraScan({ traveller, today, promise, onDone, onClose, onPick }: Inner) {
  const area = useRef<HTMLDivElement>(null);
  const corners = useRef<CornersHandle>(null);
  const view = useRef<View>({ left: 0, top: 0, right: 1, bottom: 1 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [ratio, setRatio] = useState(4 / 3);
  const follow = useCallback<CornersHandle["follow"]>((q) => corners.current?.follow(q), []);
  const { video, stage, loading, torch, light, again, takeMyself } = useScanner({ view, today, onQuad: follow });
  useHandOver(stage.name === "got" ? stage.scan : null, onDone);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const seen = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  // The picture always fills the width, so nothing at its sides is ever hidden from the guest.
  const win = useMemo<Window>(() => ({ ...size, whole: size.w * ratio }), [size, ratio]);
  useEffect(() => {
    const hidden = win.whole ? Math.max(0, (win.whole - win.h) / 2 / win.whole) : 0;
    view.current = { left: 0, right: 1, top: hidden, bottom: 1 - hidden };
  }, [win]);

  const say = words.forCamera(stage, loading !== null, traveller);
  const hint = stage.name === "looking" ? stage.hint : null;
  const live = stage.name === "looking" || stage.name === "opening";
  const fault = stage.name === "fault" ? stage.fault : null;

  return (
    <Shell
      say={say}
      traveller={traveller}
      loading={live ? loading : null}
      onClose={onClose}
      corner={torch === "none" ? <span /> : <TorchButton on={torch === "on"} onClick={light} />}
      foot={
        <>
          {fault ? null : <Privacy>{promise}</Privacy>}
          {stage.name === "looking" && stage.offerSelf && (
            <button type="button" onClick={takeMyself} disabled={loading !== null} className="btn btn-primary-night w-full">
              Take it myself
            </button>
          )}
          {(fault === "busy" || fault === "download") && (
            <button type="button" onClick={again} className="btn btn-primary-night w-full">
              Try again
            </button>
          )}
          <div className="grid grid-cols-2 gap-3">
            {fault === "browser" ? null : <PhotoButton label={fault === "denied" || fault === "no-camera" ? "Take a photo" : "Use a photo"} camera={fault === "denied" || fault === "no-camera"} onPick={onPick} disabled={stage.name === "got"} />}
            <button type="button" onClick={onClose} disabled={stage.name === "got"} className={`btn btn-ghost-night ${fault === "browser" ? "col-span-2" : ""}`}>
              Type it in
            </button>
          </div>
        </>
      }
    >
      <div ref={area} className="absolute inset-0">
        <video
          ref={video}
          playsInline
          muted
          autoPlay
          aria-label="Camera"
          onLoadedMetadata={(e) => setRatio(e.currentTarget.videoHeight / e.currentTarget.videoWidth || 4 / 3)}
          onResize={(e) => setRatio(e.currentTarget.videoHeight / e.currentTarget.videoWidth || 4 / 3)}
          className={`absolute left-0 top-1/2 w-full -translate-y-1/2 transition-opacity duration-200 ${stage.name === "looking" ? "" : "opacity-0"}`}
          style={{ height: win.whole || undefined }}
        />
        {stage.name === "checking" && (
          // eslint-disable-next-line @next/next/no-img-element -- a frame from the guest's own camera, never a file on our site
          <img src={stage.still} alt="" className="absolute left-0 top-1/2 w-full -translate-y-1/2" style={{ height: win.whole }} />
        )}
        {stage.name === "looking" && size.w > 0 && <Corners ref={corners} window={win} help={say.mood === "help"} />}
        {stage.name === "checking" && <Working />}
        {hint?.problem === "cut-off" && <Arrow to={hint.detail} />}
        {hint?.problem === "dark" && torch === "off" && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center">
            <button type="button" onClick={light} className="btn btn-primary-night">
              Turn on the light
            </button>
          </div>
        )}
        {stage.name === "got" && <Caught page={stage.scan.page} />}
      </div>
    </Shell>
  );
}

type PhotoStage = { name: "reading" } | { name: "got"; scan: Scan } | { name: "unread"; problem: Problem | null } | { name: "fault"; fault: "download" | "browser" };

function PhotoScan({ file, traveller, today, promise, onDone, onClose, onPick }: Inner & { file: File }) {
  const [stage, setStage] = useState<PhotoStage>({ name: "reading" });
  const [loading, setLoading] = useState<number | null>(0);
  const [run, setRun] = useState(0);
  const preview = useUrl(file);
  useHandOver(stage.name === "got" ? stage.scan : null, onDone);

  useEffect(() => {
    let open = true;
    const engine = new Engine((share) => open && setLoading(share));
    void (async () => {
      try {
        await engine.ready;
        if (!open) return;
        setLoading(null);
        const scan = await readUpload(file, engine, today);
        if (open) setStage({ name: "got", scan });
      } catch (e) {
        if (open) setStage(e instanceof EngineError ? { name: "fault", fault: e.why } : { name: "unread", problem: e instanceof Unreadable ? e.problem : null });
      } finally {
        engine.close();
      }
    })();
    return () => {
      open = false;
      engine.close();
    };
  }, [file, today, run]);

  const again = () => {
    setLoading(0);
    setStage({ name: "reading" });
    setRun((n) => n + 1);
  };
  const say = stage.name === "reading" ? words.reading : stage.name === "got" ? words.forCamera(stage, false) : stage.name === "unread" ? words.unread(stage.problem) : words.fault(stage.fault);

  return (
    <Shell
      say={say}
      traveller={traveller}
      loading={stage.name === "reading" ? loading : null}
      onClose={onClose}
      corner={<span />}
      foot={
        <>
          <Privacy>{promise}</Privacy>
          {stage.name === "fault" && stage.fault === "download" && (
            <button type="button" onClick={again} className="btn btn-primary-night w-full">
              Try again
            </button>
          )}
          <div className="grid grid-cols-2 gap-3">
            <PhotoButton label="Another photo" onPick={onPick} disabled={stage.name === "got"} />
            <button type="button" onClick={onClose} disabled={stage.name === "got"} className="btn btn-ghost-night">
              Type it in
            </button>
          </div>
        </>
      }
    >
      <div className="absolute inset-0 pb-1 pt-10">
        {/* eslint-disable-next-line @next/next/no-img-element -- the guest's own photo, straight from their phone */}
        {preview && stage.name !== "got" && <img src={preview} alt="The photo you chose" className="h-full w-full object-contain" />}
        {stage.name === "reading" && <Working />}
        {stage.name === "got" && <Caught page={stage.scan.page} />}
      </div>
    </Shell>
  );
}

function PhotoButton({ label, camera = false, disabled, onPick }: { label: string; camera?: boolean; disabled?: boolean; onPick(f: File): void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="btn btn-ghost-night">
        {label}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={PHOTO_TYPES}
        capture={camera ? "environment" : undefined}
        onChange={(e) => {
          const [file] = e.target.files ?? [];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
    </>
  );
}

function TorchButton({ on, onClick }: { on: boolean; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label="Phone light" className={`grid h-11 w-11 place-items-center rounded-full transition-colors ${on ? "bg-ink text-ivory" : "bg-ink/6 text-ink hover:bg-ink/12"}`}>
      <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
        <path d="M11 2.5 4.75 11H9.5L9 17.5 15.25 9H10.5L11 2.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

const PLACE: Record<string, { at: string; turn: number }> = {
  left: { at: "left-3 top-1/2 -translate-y-1/2", turn: 180 },
  right: { at: "right-3 top-1/2 -translate-y-1/2", turn: 0 },
  top: { at: "left-1/2 top-10 -translate-x-1/2", turn: -90 },
  bottom: { at: "bottom-3 left-1/2 -translate-x-1/2", turn: 90 },
};

/** Stands at the side to move towards, clear of the page. */
function Arrow({ to }: { to: string }) {
  const place = PLACE[to];
  if (!place) return null;
  return (
    <span aria-hidden="true" className={`absolute grid h-13 w-13 place-items-center rounded-full bg-night-900/80 text-honey-soft ${place.at}`}>
      <svg viewBox="0 0 24 24" className="h-7 w-7" style={{ transform: `rotate(${place.turn}deg)` }}>
        <path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

const Working = () => (
  <span aria-hidden="true" className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-night-900/80">
    <Spinner size={26} className="text-ivory motion-reduce:animate-none" />
  </span>
);

/** The page on its own, so it's clear the picture was taken and came out. */
function Caught({ page }: { page: Blob }) {
  const url = useUrl(page);
  return (
    <div className="absolute inset-0 grid place-items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- made in this browser, never uploaded from here */}
      {url && <img src={url} alt="Your passport’s photo page" className="oxd-scan-caught rounded-xl border-4 border-sage-soft object-cover" style={{ width: `${PAGE.fill * 100}%`, aspectRatio: "125 / 88" }} />}
    </div>
  );
}

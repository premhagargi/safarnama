"use client";
/** The way into scanning from a passport form. The scanner itself is only fetched when someone asks for it. */
import { useRef, useState, type ComponentType } from "react";
import type { Scan } from "@/lib/passport-scan/page-reader";
import { Spinner } from "@/components/ui/Spinner";
import type { ScanStart } from "./PassportScanner";

type Props = {
  traveller?: string;
  promise: string;
  /** Scanned already: offer another go, more quietly. */
  done?: boolean;
  onScan(scan: Scan): void;
};
type Screen = ComponentType<{ start: ScanStart; traveller?: string; today: string; promise: string; onDone(s: Scan): void; onClose(): void }>;

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

export function ScanEntry({ traveller, promise, done = false, onScan }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [Screen, setScreen] = useState<{ it: Screen } | null>(null);
  const [start, setStart] = useState<ScanStart | null>(null);
  const [busy, setBusy] = useState<ScanStart["kind"] | null>(null);
  const [problem, setProblem] = useState(false);

  const open = async (how: ScanStart) => {
    if (busy) return;
    setProblem(false);
    setBusy(how.kind);
    try {
      const { PassportScanner } = await import("./PassportScanner");
      setScreen({ it: PassportScanner });
      setStart(how);
    } catch {
      setProblem(true);
    } finally {
      setBusy(null);
    }
  };
  const main = done ? "btn btn-ghost-paper" : "btn btn-primary-paper";

  return (
    <div className="grid gap-2">
      <div className="flex gap-3">
        {/* A laptop's camera can't get close enough to read print, so only phones and tablets are offered theirs. */}
        <span className="hidden pointer-coarse:contents">
          <button type="button" onClick={() => void open({ kind: "camera" })} disabled={busy !== null} aria-busy={busy === "camera"} className={`${main} max-sm:flex-1 max-sm:px-3 sm:min-w-44`}>
            {busy === "camera" ? <Spinner size={14} /> : <CameraIcon />}
            {done ? "Scan again" : "Scan passport"}
          </button>
        </span>
        <span className="contents pointer-coarse:hidden">
          <button type="button" onClick={() => input.current?.click()} disabled={busy !== null} aria-busy={busy === "file"} className={`${main} min-w-44`}>
            {busy === "file" ? <Spinner size={14} /> : <CameraIcon />}
            {done ? "Another photo" : "Read from a photo"}
          </button>
        </span>
        <span className="hidden pointer-coarse:contents">
          <button type="button" onClick={() => input.current?.click()} disabled={busy !== null} aria-busy={busy === "file"} className="btn btn-ghost-paper max-sm:flex-1 max-sm:px-3 sm:min-w-36">
            {busy === "file" ? <Spinner size={14} /> : null}
            Use a photo
          </button>
        </span>
      </div>
      {problem ? (
        <p role="alert" className="t-body-sm text-crimson">
          The scanner didn&rsquo;t load. Check your connection and try again, or type the details in.
        </p>
      ) : (
        !done && (
          <p className="t-body-sm text-ink-muted">
            <span className="pointer-coarse:hidden">We fill in the form from it. On your phone, the camera can do this for you. </span>
            <span className="hidden pointer-coarse:inline">Your phone reads the page and fills in the form. </span>
            {promise}
          </p>
        )
      )}
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          e.stopPropagation();
          const [file] = e.target.files ?? [];
          e.target.value = "";
          if (file) void open({ kind: "file", file });
        }}
      />
      {Screen && start && (
        <Screen.it
          start={start}
          traveller={traveller}
          today={today()}
          promise={promise}
          onClose={() => setStart(null)}
          onDone={(scan) => {
            setStart(null);
            onScan(scan);
          }}
        />
      )}
    </div>
  );
}

const CameraIcon = () => (
  <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
    <path d="M3 7V4.75C3 3.78 3.78 3 4.75 3H7M13 3h2.25C16.22 3 17 3.78 17 4.75V7M17 13v2.25c0 .97-.78 1.75-1.75 1.75H13M7 17H4.75C3.78 17 3 16.22 3 15.25V13M6 10h8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

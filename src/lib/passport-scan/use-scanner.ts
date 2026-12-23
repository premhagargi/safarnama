"use client";

/** Runs one scan with the camera: opens it, feeds the reader, and says what the screen should show. */
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { ScanSession, type Hint, type Quad, type View } from "@passport/core";
import { Engine, EngineError } from "./engine";
import { LiveScan } from "./live";
import { readPage, type Scan } from "./page-reader";
import { frameOf, LightEye, pixelsOf } from "./pictures";
import { codeBoxes } from "./reader";

export type Fault = "denied" | "no-camera" | "busy" | "download" | "browser";
export type Stage =
  | { name: "opening" }
  | { name: "looking"; hint: Hint | null; reading: boolean; missed: boolean; offerSelf: boolean }
  | { name: "checking"; still: string }
  | { name: "got"; scan: Scan }
  | { name: "fault"; fault: Fault };

/** How often to look at the light, in milliseconds. */
const LOOK = 150;
/** Live frames are read at most this wide or tall. */
const LIVE_SIDE = 1920;
/** Two live readings must agree, and the photo is a third. */
const AGREE = 2;
const MISSED_MS = 4000;

type Lens = MediaTrackCapabilities & { torch?: boolean; zoom?: { min: number; max: number }; focusMode?: string[] };
const lensOf = (t?: MediaStreamTrack) => (t?.getCapabilities?.() ?? {}) as Lens;
const setLens = (t: MediaStreamTrack | undefined, by: object) => t?.applyConstraints({ advanced: [by as MediaTrackConstraintSet] }).catch(() => undefined);

async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("none", "NotFoundError");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
  const [track] = stream.getVideoTracks();
  const lens = lensOf(track);
  if (lens.focusMode?.includes("continuous")) void setLens(track, { focusMode: "continuous" });
  // Zoomed in a little, the phone is held further away, where it can focus and doesn't shade the page.
  if (lens.zoom && lens.zoom.min <= 1 && lens.zoom.max >= 1.6) void setLens(track, { zoom: 1.6 });
  return stream;
}

const faultOf = (e: unknown): Fault => {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  return name === "NotFoundError" || name === "OverconstrainedError" ? "no-camera" : "busy";
};

export function useScanner({ view, today, onQuad }: { view: RefObject<View>; today: string; onQuad(q: Quad | null): void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [stage, setStage] = useState<Stage>({ name: "opening" });
  /** Share of the reader that has arrived, or null once it can read. */
  const [loading, setLoading] = useState<number | null>(0);
  const [torch, setTorch] = useState<"none" | "off" | "on">("none");
  const [run, setRun] = useState(0);
  const track = useRef<MediaStreamTrack | undefined>(undefined);
  const self = useRef(false);

  const again = useCallback(() => {
    setStage({ name: "opening" });
    setLoading(0);
    setRun((n) => n + 1);
  }, []);
  const takeMyself = useCallback(() => {
    self.current = true;
  }, []);
  const light = useCallback(() => {
    setTorch((t) => {
      if (t === "none") return t;
      void setLens(track.current, { torch: t === "off" });
      return t === "off" ? "on" : "off";
    });
  }, []);

  useEffect(() => {
    let open = true;
    let stream: MediaStream | null = null;
    let timer = 0;
    self.current = false;
    const engine = new Engine((share) => open && setLoading(share));
    const fail = (fault: Fault) => {
      if (!open) return;
      stream?.getTracks().forEach((t) => t.stop());
      setTorch("none");
      setStage({ name: "fault", fault });
    };
    void engine.ready.then(
      () => open && setLoading(null),
      (e) => fail(e instanceof EngineError ? e.why : "browser"),
    );

    const scan = async () => {
      try {
        stream = await openCamera();
      } catch (e) {
        return fail(faultOf(e));
      }
      const screen = video.current;
      if (!open || !screen) return stream.getTracks().forEach((t) => t.stop());
      track.current = stream.getVideoTracks()[0];
      // Another app can take the camera away, or the phone can put it to sleep.
      track.current.addEventListener("ended", () => fail("busy"));
      setTorch(lensOf(track.current).torch ? "off" : "none");
      screen.srcObject = stream;
      await screen.play().catch(() => undefined);
      if (!open) return;
      setStage({ name: "looking", hint: null, reading: false, missed: false, offerSelf: false });
      begin(screen);
    };

    const begin = (screen: HTMLVideoElement) => {
      const session = new ScanSession(today, view.current, AGREE);
      const live = new LiveScan(session);
      const eye = new LightEye();
      const canvas = document.createElement("canvas");
      let busy = false, ready = false, missedAt = -Infinity, known: ReturnType<typeof codeBoxes> = [], seen: Quad | null = null, still = false;
      void engine.ready.then(() => (ready = true)).catch(() => undefined);

      const read = async () => {
        busy = true;
        try {
          const frame = frameOf(screen, LIVE_SIDE, canvas);
          const grid = eye.look(frame);
          if (!grid) return;
          const lines = await engine.read(pixelsOf(frame), "live", still ? known : []);
          known = codeBoxes(lines);
          if (open) live.read({ at: performance.now(), width: frame.width, height: frame.height, grid }, lines);
        } catch {
          known = []; // One frame that couldn't be read is no reason to stop.
        } finally {
          busy = false;
        }
      };

      const take = async (byHand: boolean) => {
        busy = true;
        const frame = frameOf(screen, LIVE_SIDE);
        setStage({ name: "checking", still: frame.toDataURL("image/jpeg", 0.7) });
        navigator.vibrate?.(30);
        const quad = seen?.map((p) => ({ x: p.x * frame.width, y: p.y * frame.height })) as Quad | undefined;
        const whole: Quad = [{ x: 0, y: 0 }, { x: frame.width, y: 0 }, { x: frame.width, y: frame.height }, { x: 0, y: frame.height }];
        const scan = await readPage(frame, quad ?? whole, engine, session, byHand).catch(() => null);
        if (!open) return;
        if (scan) {
          stream?.getTracks().forEach((t) => t.stop());
          setTorch("none");
          return setStage({ name: "got", scan });
        }
        busy = false;
        known = [];
        missedAt = performance.now();
        setStage({ name: "looking", hint: null, reading: false, missed: true, offerSelf: true });
        timer = window.setTimeout(tick, LOOK);
      };

      const tick = () => {
        if (!open) return;
        timer = window.setTimeout(tick, LOOK);
        if (!ready || document.hidden || !screen.videoWidth) return;
        if (self.current) {
          self.current = false;
          window.clearTimeout(timer);
          return void take(true);
        }
        const at = performance.now();
        const grid = eye.look(screen);
        const now = grid && live.see(at, grid);
        if (now) {
          const { state } = now;
          still = now.still;
          seen = state.quad;
          onQuad(still ? state.quad : null);
          if (state.phase === "shoot" || state.phase === "worn") {
            // Wait for a steady hand, or the photo would be the blurred one.
            if (!still) live.wait();
            else {
              window.clearTimeout(timer);
              return void take(state.phase === "worn");
            }
          } else {
            const next: Stage = { name: "looking", hint: state.hint, reading: state.phase === "reading", missed: at - missedAt < MISSED_MS && !state.hint, offerSelf: state.offerSelf };
            setStage((old) => (same(old, next) ? old : next));
          }
        }
        if (!busy) void read();
      };
      tick();
    };

    void scan();
    return () => {
      open = false;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      engine.close();
    };
  }, [run, today, view, onQuad]);

  return { video, stage, loading, torch, light, again, takeMyself };
}

const same = (a: Stage, b: Stage) =>
  a.name === "looking" && b.name === "looking" && a.reading === b.reading && a.missed === b.missed && a.offerSelf === b.offerSelf && a.hint?.problem === b.hint?.problem && a.hint?.detail === b.hint?.detail && a.hint?.wording === b.hint?.wording;

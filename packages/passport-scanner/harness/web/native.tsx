/** Stands in for the phone's camera on a test page: plays a film from harness/film.py and hands over what it holds. */
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Frame } from "../../src/core";
import type { CameraProps, Permission, Photo, Taken } from "../../src/native";

type Film = { page: string; frames: (Frame & { turned180?: Frame["lines"] })[] };
const q = new URLSearchParams(location.search);
const film = q.get("film") ?? "good";
const speed = Number(q.get("speed") ?? 1);
let allowed: Permission = { granted: q.get("access") !== "ask" && q.get("access") !== "denied", canAskAgain: q.get("access") !== "denied" };
let current: { i: number; film: Film } | null = null;
const kept = new Set<string>();
const note = (what: string, data?: unknown) => ((window as any).log ??= []).push([Math.round(performance.now()), what, data]);

export const scanner = {
  getPermissionAsync: async () => allowed,
  requestPermissionAsync: async () => (allowed = { granted: q.get("say") !== "no", canAskAgain: false }),
  discardAsync: async (uri: string) => (note("discard"), kept.delete(uri)),
  discardAllAsync: async () => (note("discardAll", kept.size), kept.clear()),
  async cutPhotoAsync(uri: string, c: number[], longest: number): Promise<Photo & { bytes: number }> {
    const img = new Image();
    img.src = uri;
    await img.decode();
    const at = (i: number) => ({ x: (c[i * 2] ?? 0) * img.width, y: (c[i * 2 + 1] ?? 0) * img.height });
    const [a, b, , d] = [at(0), at(1), at(2), at(3)];
    const cx = (at(0).x + at(1).x + at(2).x + at(3).x) / 4, cy = (at(0).y + at(1).y + at(2).y + at(3).y) / 4;
    const w = Math.hypot(b.x - a.x, b.y - a.y) * 1.03, h = Math.hypot(d.x - a.x, d.y - a.y) * 1.03, k = Math.min(3, longest / w);
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [Math.round(w * k), Math.round(h * k)];
    const g = canvas.getContext("2d")!;
    g.translate(canvas.width / 2, canvas.height / 2);
    g.rotate(-Math.atan2(b.y - a.y, b.x - a.x));
    g.scale(k, k);
    g.drawImage(img, -cx, -cy);
    const out = canvas.toDataURL("image/jpeg", 0.88);
    kept.delete(uri);
    kept.add(out);
    note("cut", { w: canvas.width, h: canvas.height });
    return { uri: out, width: canvas.width, height: canvas.height, bytes: out.length * 0.75 };
  },
};

const src = (i: number) => `/film/${film}/${String(i).padStart(3, "0")}.jpg`;

export function PassportCamera({ ref, style, active, turn, torch, onFrame, onReady, onFault }: CameraProps) {
  const [i, setI] = useState(0);
  const latest = useRef({ turn, onFrame, torch });
  latest.current = { turn, onFrame, torch };
  useImperativeHandle(ref, () => ({
    async takePhotoAsync(): Promise<Taken> {
      await new Promise((r) => setTimeout(r, 350));
      if (!current) throw new Error("no camera");
      const f = current.film.frames[current.i]!;
      note("photo", current.i);
      const uri = `${src(current.i)}?${Math.random()}`;
      kept.add(uri);
      return { uri, width: f.width, height: f.height, frame: seen(f, latest.current.turn) };
    },
  }));
  useEffect(() => {
    if (!active) return;
    if (q.get("fault")) return void setTimeout(() => onFault({ nativeEvent: { code: q.get("fault") as "no-camera" } }), 300);
    let stop = false;
    void (async () => {
      const data = (await (await fetch(`/film/${film}.json`)).json()) as Film;
      await Promise.all(data.frames.slice(0, 200).map((_, n) => { const im = new Image(); im.src = src(n); return im.decode().catch(() => undefined); }));
      onReady({ nativeEvent: { fieldOfView: 53, nearest: 200, maxZoom: 8, hasTorch: true } });
      const from = performance.now();
      const step = () => {
        if (stop) return;
        const at = (performance.now() - from) * speed;
        let n = data.frames.findIndex((f) => f.at > at) - 1;
        if (n < 0) n = at < 200 ? 0 : data.frames.length - 1;
        // The film holds its last picture, still moving in time, so waits and offers can be tested.
        const f = data.frames[n]!;
        if (current?.i !== n || n === data.frames.length - 1) {
          current = { i: n, film: data };
          setI(n);
          latest.current.onFrame({ nativeEvent: { ...seen(f, latest.current.turn), at } });
        }
        setTimeout(step, 166 / speed);
      };
      step();
    })();
    return () => {
      stop = true;
    };
  }, [active]);
  return <img src={src(i)} alt="" style={{ ...(style as object), objectFit: "cover", filter: torch ? "brightness(1.6)" : undefined }} />;
}
const seen = (f: Film["frames"][number], turn: number): Frame => (turn && f.turned180 ? { ...f, turn, lines: turn === 180 ? f.turned180 : [] } : f);

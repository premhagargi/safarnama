/** Reads one still picture in full: finds the page, cuts it out, and reads everything printed on it. */
import { look, ScanSession, type Frame, type Problem, type Quad, type ScanDraft, type Spots } from "@passport/core";
import type { Engine } from "./engine";
import { areaAround, cut, frameOf, jpeg, LightEye, pixelsOf, straighten } from "./pictures";

export type Scan = {
  draft: ScanDraft;
  /** Where each detail sits on `page`, as shares of it. */
  spots: Spots;
  /** The page alone, upright. Only ever shown, never sent. */
  page: Blob;
  /** The page with a little table around it, for a booking that asks for a photo. */
  photo: File;
  /** Some of the code lines couldn't be proven, so more is asked of the guest. */
  worn: boolean;
};

const WHOLE = { left: 0, top: 0, right: 1, bottom: 1 };
/** Wide enough for the smallest print, small enough for an old phone. */
const PAGE_SIDE = 1600, UPLOAD_SIDE = 2000;

async function frameFrom(c: HTMLCanvasElement, engine: Engine, effort: "live" | "photo"): Promise<Frame> {
  const grid = new LightEye().look(c);
  if (!grid) throw new Error("no picture");
  return { at: Date.now(), width: c.width, height: c.height, grid, lines: await engine.read(pixelsOf(c), effort) };
}

/** Cuts the page out and reads it closely. The session decides whether that agrees with everything seen before. */
export async function readPage(source: HTMLCanvasElement | ImageBitmap, quad: Quad, engine: Engine, session: ScanSession, byHand: boolean): Promise<Scan | null> {
  const page = cut(source, areaAround(quad, source.width, source.height, 0.07), PAGE_SIDE);
  const frame = await frameFrom(page, engine, "photo");
  const end = session.photo(frame, byHand);
  const { draft, spots, quad: share } = session.current;
  if (end === "again" || !draft) return null;
  const corners = share?.map((p) => ({ x: p.x * page.width, y: p.y * page.height })) as Quad | undefined;
  const [shown, kept] = await Promise.all([jpeg(corners ? straighten(page, corners) : page, 0.85), jpeg(page, 0.88)]);
  return { draft, spots, page: shown, photo: new File([kept], "passport-photo.jpg", { type: "image/jpeg" }), worn: end === "worn" };
}

export class Unreadable extends Error {
  constructor(readonly problem: Problem | null) {
    super(problem ?? "unreadable");
  }
}

/** A photo the guest already has. Phone photos hold far more than the reader needs, so the page is found on a smaller copy first. */
export async function readUpload(file: Blob, engine: Engine, today: string): Promise<Scan> {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw new Unreadable(null);
  try {
    const small = frameOf(picture, UPLOAD_SIDE);
    let seen = look(await frameFrom(small, engine, "live"), WHOLE);
    if (!seen.page) seen = look(await frameFrom(small, engine, "photo"), WHOLE);
    const wrong = (["aadhaar", "not-passport", "wrong-page"] as const).find((p) => seen.problems[p]);
    if (wrong) throw new Unreadable(wrong);
    if (!seen.page) throw new Unreadable((Object.keys(seen.problems)[0] as Problem | undefined) ?? null);
    const back = picture.width / small.width;
    const quad = seen.page.quad.map((p) => ({ x: p.x * back, y: p.y * back })) as Quad;
    const scan = await readPage(picture, quad, engine, new ScanSession(today, WHOLE, 1), true);
    if (!scan) throw new Unreadable((Object.keys(seen.problems)[0] as Problem | undefined) ?? null);
    return scan.worn ? { ...scan, draft: askAll(scan.draft) } : scan;
  } finally {
    picture.close();
  }
}

/** One look at a worn page proves little, so every detail that was read is asked about. */
function askAll(d: ScanDraft): ScanDraft {
  const read = (Object.keys(d.details) as (keyof ScanDraft["details"])[]).filter((f): f is ScanDraft["confirm"][number] => f !== "issuer" && !!d.details[f]);
  return { ...d, confirm: [...new Set([...d.confirm, ...read.filter((f) => !d.missing.includes(f))])] };
}

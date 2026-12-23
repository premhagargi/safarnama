/** Everything that touches a canvas: grabbing frames, cutting out the page, and making the small copies we show and keep. */
import type { LightGrid, Quad } from "@passport/core/types";
import { GRID_ROWS, GRID_STEP, GRID_WIDTH, lightGrid } from "./light";
import type { Pixels } from "./pixels";

type Source = HTMLVideoElement | HTMLCanvasElement | ImageBitmap;
type Area = { x: number; y: number; w: number; h: number };

const sizeOf = (s: Source) => (s instanceof HTMLVideoElement ? { w: s.videoWidth, h: s.videoHeight } : { w: s.width, h: s.height });

function draw(s: Source, w: number, h: number, from?: Area, canvas = document.createElement("canvas")): HTMLCanvasElement {
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("no canvas");
  const { w: sw, h: sh } = sizeOf(s), a = from ?? { x: 0, y: 0, w: sw, h: sh };
  pen.imageSmoothingQuality = "high";
  pen.drawImage(s, a.x, a.y, a.w, a.h, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export const pixelsOf = (c: HTMLCanvasElement): Pixels => {
  const { data, width, height } = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
  return { data, width, height };
};

/** The whole frame, no bigger than the reader can use. Live frames pass a canvas to reuse, because phones run out of new ones. */
export function frameOf(s: Source, longest: number, into?: HTMLCanvasElement): HTMLCanvasElement {
  const { w, h } = sizeOf(s), shrink = Math.min(1, longest / Math.max(w, h));
  return draw(s, w * shrink, h * shrink, undefined, into);
}

/** Looks at light several times a second, so it reuses one canvas and takes only every few rows. */
export class LightEye {
  private pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

  look(video: HTMLVideoElement | HTMLCanvasElement): LightGrid | null {
    const { w, h } = sizeOf(video);
    if (!this.pen || !w || !h) return null;
    const width = Math.max(GRID_STEP * 8, Math.floor(Math.min(GRID_WIDTH, w) / GRID_STEP) * GRID_STEP), height = GRID_ROWS * 8;
    const { canvas } = this.pen;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    // Rows are skipped, not blended, or every frame would look a little blurred.
    this.pen.imageSmoothingEnabled = w > GRID_WIDTH * 1.2;
    this.pen.drawImage(video, 0, 0, width, height);
    return lightGrid(this.pen.getImageData(0, 0, width, height), 1);
  }
}

/** The part of the picture that holds the page, with some table around it so all four corners stay in. */
export function areaAround(quad: Quad, w: number, h: number, room: number): Area {
  const xs = quad.map((p) => p.x), ys = quad.map((p) => p.y);
  const pad = (Math.max(...xs) - Math.min(...xs)) * room;
  const x = Math.max(0, Math.min(...xs) - pad), y = Math.max(0, Math.min(...ys) - pad);
  return { x, y, w: Math.min(w, Math.max(...xs) + pad) - x, h: Math.min(h, Math.max(...ys) + pad) - y };
}

export function cut(s: Source, area: Area, width: number): HTMLCanvasElement {
  const k = Math.min(1, width / Math.max(area.w, area.h));
  return draw(s, area.w * k, area.h * k, area);
}

/** The page on its own, upright and square, for checking against. Its corners map straight onto the picture's. */
export function straighten(s: HTMLCanvasElement, quad: Quad, width = 1250): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((width * 88) / 125);
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("no canvas");
  const [tl, tr, , bl] = quad;
  const ax = (tr.x - tl.x) / canvas.width, ay = (tr.y - tl.y) / canvas.width;
  const bx = (bl.x - tl.x) / canvas.height, by = (bl.y - tl.y) / canvas.height;
  const det = ax * by - bx * ay;
  pen.imageSmoothingQuality = "high";
  pen.setTransform(by / det, -ay / det, -bx / det, ax / det, (bx * tl.y - by * tl.x) / det, (ay * tl.x - ax * tl.y) / det);
  pen.drawImage(s, 0, 0);
  return canvas;
}

export const jpeg = (c: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", quality));

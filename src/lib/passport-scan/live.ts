/**
 * Pairs a slow reader with a quick eye. Reading the text in one frame takes a browser about a second, but tips have
 * to keep up with the guest's hands. So light and sharpness are looked at several times a second, and each look uses
 * the newest reading. If the phone has moved since that reading, its own light is used, because glare and thumbs are
 * judged at the very places the letters were found.
 */
import type { LightGrid, ScanSession, ScanState, TextLine } from "@passport/core";

type Shot = { at: number; width: number; height: number; grid: LightGrid };

/** Average change in brightness per cell, out of 255, that still counts as the same view. */
const SAME = 9;

export function sameView(a: LightGrid, b: LightGrid): boolean {
  let sum = 0;
  for (let i = 0; i < a.mean.length; i++) sum += Math.abs(a.mean[i] - b.mean[i]);
  return sum / a.mean.length < SAME;
}

export class LiveScan {
  private last: (Shot & { lines: TextLine[] }) | null = null;
  private fresh = false;

  constructor(private session: ScanSession) {}

  /** A reading came back. */
  read(shot: Shot, lines: TextLine[]) {
    this.last = { ...shot, lines };
    this.fresh = true;
  }

  /** A quick look. Null until the first reading is in. */
  see(at: number, grid: LightGrid): { state: ScanState; still: boolean } | null {
    const { last } = this;
    if (!last) return null;
    const still = sameView(grid, last.grid);
    const repeat = !this.fresh;
    this.fresh = false;
    const state = this.session.push({ at, width: last.width, height: last.height, lines: last.lines, grid: still ? grid : last.grid, repeat });
    return { state, still };
  }

  /** The phone moved just before the photo. Ask again at the next steady moment. */
  wait() {
    this.session.wait();
  }
}

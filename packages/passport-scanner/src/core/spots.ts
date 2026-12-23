/** Where each detail is printed on the page, so the check screen can zoom in on it. */
import type { Field, PassportDetails, TextLine } from "./types";
import type { PageShape } from "./page";
import { codeSpellings, printedDates } from "./printed";

/** Left, top, width and height as shares of the page. */
export type Spot = [number, number, number, number];
export type Spots = Partial<Record<Field, Spot>>;

/** Both code lines, for anything not found in print. */
export const CODE_SPOT: Spot = [0.03, 0.75, 0.94, 0.2];

export function findSpots(d: PassportDetails, printed: TextLine[], page: PageShape | null): Spots {
  if (!page) return {};
  const [tl, tr, , bl] = page.quad;
  const across = { x: tr.x - tl.x, y: tr.y - tl.y }, down = { x: bl.x - tl.x, y: bl.y - tl.y };
  const wide = across.x ** 2 + across.y ** 2, tall = down.x ** 2 + down.y ** 2;
  const place = (l: TextLine): Spot | null => {
    const xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < 8; i += 2) {
      const p = { x: (l.box[i] ?? 0) - tl.x, y: (l.box[i + 1] ?? 0) - tl.y };
      xs.push((p.x * across.x + p.y * across.y) / wide);
      ys.push((p.x * down.x + p.y * down.y) / tall);
    }
    const left = Math.min(...xs), top = Math.min(...ys);
    return left > -0.05 && top > -0.05 && top < 1 ? [left, top, Math.max(...xs) - left, Math.max(...ys) - top] : null;
  };
  const tight = (s: string) => s.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const find = (ok: (l: TextLine) => boolean) => {
    const l = printed.find(ok);
    return (l && place(l)) ?? undefined;
  };
  const name = (v: string) => (v ? find((l) => codeSpellings(l.text).some((s) => tight(s) === tight(v))) : undefined);
  const date = (v: string) => (v ? find((l) => printedDates([l.text]).includes(v)) : undefined);
  const out: Spots = {
    surname: name(d.surname),
    givenNames: name(d.givenNames),
    number: d.number ? find((l) => tight(l.text) === d.number) : undefined,
    dob: date(d.dob),
    expiresOn: date(d.expiresOn),
    issuedOn: date(d.issuedOn),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v));
}

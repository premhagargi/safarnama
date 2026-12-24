/**
 * Where the phone app holds each photo in its half-screen frame, so the landmark
 * sits in the clear part above the words. `x` and `y` are percentages, as in CSS
 * object-position; `rise` makes the photo that much taller and drops its top, for
 * photos whose subject sits low. Photos not listed sit in the middle.
 */
import type { CataloguePhoto } from "./catalogue-types";

const MIDDLE: CataloguePhoto["frame"] = { x: 50, y: 50, rise: 0 };

const FRAMES: Record<string, CataloguePhoto["frame"]> = {
  "/media/spiti/hero.jpg": { x: 50, y: 50, rise: 15 },
  "photo-1673246239376": { x: 68, y: 50, rise: 35 },
  "photo-1617159156637": { x: 42, y: 50, rise: 15 },
  "/media/spiti/hero-portrait.jpg": { x: 50, y: 42, rise: 0 },
  "/media/jaisalmer/hero.jpg": { x: 62, y: 50, rise: 35 },
  "/media/jaisalmer/hero-portrait.jpg": { x: 50, y: 100, rise: 0 },
  "/media/udaipur/gallery-1.jpg": { x: 50, y: 60, rise: 0 },
  "/media/udaipur/hero-portrait.jpg": { x: 50, y: 78, rise: 0 },
  "/media/varanasi/hero.jpg": { x: 60, y: 50, rise: 15 },
  "/media/varanasi/portrait-1.jpg": { x: 50, y: 60, rise: 0 },
  "/media/varanasi/portrait-2.jpg": { x: 50, y: 90, rise: 0 },
  "/media/kutch/hero.jpg": { x: 50, y: 50, rise: 40 },
  "/media/kutch/gallery-1.jpg": { x: 78, y: 50, rise: 35 },
  "/media/kutch/gallery-2.jpg": { x: 50, y: 50, rise: 50 },
  "/media/kutch/hero-portrait.jpg": { x: 50, y: 60, rise: 0 },
  "photo-1685346388921": { x: 76, y: 50, rise: 0 },
  "photo-1552985721": { x: 40, y: 50, rise: 35 },
  "/media/meghalaya/hero-portrait.jpg": { x: 50, y: 60, rise: 0 },
  "photo-1552465011": { x: 92, y: 50, rise: 0 },
  "photo-1664542777435": { x: 62, y: 50, rise: 0 },
  "photo-1580674684081": { x: 82, y: 50, rise: 0 },
  "photo-1705291700057": { x: 38, y: 50, rise: 30 },
  "photo-1518684079": { x: 50, y: 60, rise: 0 },
  "photo-1582729845428": { x: 38, y: 50, rise: 0 },
  "photo-1589304122321": { x: 62, y: 50, rise: 25 },
  "photo-1565967511849": { x: 82, y: 50, rise: 0 },
  "photo-1768021807795": { x: 50, y: 45, rise: 0 },
  "photo-1508964942454": { x: 50, y: 40, rise: 0 },
  "photo-1528127269322": { x: 68, y: 50, rise: 15 },
  "photo-1787058218898": { x: 50, y: 88, rise: 0 },
  "photo-1559592413": { x: 50, y: 40, rise: 0 },
};

export const frameOf = (src: string): CataloguePhoto["frame"] => FRAMES[src.match(/photo-\d+/)?.[0] ?? src] ?? MIDDLE;

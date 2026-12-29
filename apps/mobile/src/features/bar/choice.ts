/** The guest's own bottom bar. Explore and Account stay put, so there is always a way home and a way to change this. */
import { createStore } from "~/lib/store";
import { PLACES } from "./places";

export const USUAL: readonly string[] = ["saved", "trips"];
export const MOST = 3;

/** Only places that exist, each once, and no more than fit. */
export function tidy(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const known = new Set(PLACES.map((p) => p.route));
  return [...new Set(raw.filter((r): r is string => typeof r === "string" && known.has(r)))].slice(0, MOST);
}

export const barStore = createStore<string[]>([...USUAL], { key: "oxd.bar", read: tidy });

export const added = (now: string[], route: string) => (now.includes(route) || now.length >= MOST ? now : [...now, route]);
export const removed = (now: string[], route: string) => now.filter((r) => r !== route);

/** One step towards Explore (-1) or Account (1). */
export function moved(now: string[], route: string, by: -1 | 1): string[] {
  const from = now.indexOf(route);
  const to = from + by;
  if (from < 0 || to < 0 || to >= now.length) return now;
  const next = [...now];
  next.splice(from, 1);
  next.splice(to, 0, route);
  return next;
}

export const isUsual = (now: string[]) => now.length === USUAL.length && now.every((r, i) => r === USUAL[i]);

/** Floating pill (the default), or a bar fixed to the bottom edge like most apps. */
export type BarShape = "pill" | "fixed";
export const barShapeStore = createStore<BarShape>("pill", { key: "oxd.bar.shape", read: (raw) => (raw === "pill" || raw === "fixed" ? raw : null) });

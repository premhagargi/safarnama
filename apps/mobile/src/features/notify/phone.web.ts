/** The browser version has no phone behind it. Tests put a pretend one on `window.__phone`. */
import type { Allowed, Later, Opened } from "./phone";

export type { Allowed, Later, Opened };
interface Pretend {
  allowed: Allowed;
  answer?: Allowed;
  token?: string;
  reminders?: Later[];
  settingsOpened?: number;
  tap?: (o: Opened) => void;
  arrive?: (path: string) => boolean;
}
const phone = (): Pretend | undefined => (globalThis as { __phone?: Pretend }).__phone;

export const allowed = async (): Promise<Allowed> => phone()?.allowed ?? "blocked";
export async function askPhone(): Promise<Allowed> {
  const p = phone();
  if (!p) return "blocked";
  if (p.allowed === "ask") p.allowed = p.answer ?? "yes";
  return p.allowed;
}
export async function openPhoneSettings() {
  const p = phone();
  if (p) p.settingsOpened = (p.settingsOpened ?? 0) + 1;
}
export async function address(): Promise<{ token: string; platform: "ios" | "android" } | null> {
  const token = phone()?.token;
  return token ? { token, platform: "android" } : null;
}
export async function setReminders(list: Later[]) {
  const p = phone();
  if (p) p.reminders = list;
}
export async function clearPhone() {
  const p = phone();
  if (p) p.reminders = [];
}
export function listen(on: { arrived: (path: string) => boolean; tapped: (o: Opened) => void }): () => void {
  const p = phone();
  if (p) Object.assign(p, { tap: on.tapped, arrive: on.arrived });
  return () => {};
}

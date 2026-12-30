/** What a guest is about to book. Held in memory only: names and numbers never touch the phone's storage before they book. */
import * as Crypto from "expo-crypto";
import { createStore } from "~/lib/store";

export type Room = "twin" | "single";
export interface Person {
  name: string;
  age: string;
  gender: string;
}
export interface Draft {
  trip: string;
  departure: string;
  count: number;
  room: Room;
  you: Person;
  phone: string;
  others: Person[];
  emergency: { name: string; phone: string; relation: string };
  whatsapp: boolean;
  /** Trips abroad: everyone has insurance with medical and evacuation cover (required). */
  insured: boolean;
  /** Each traveller pays their own share by link; the lead pays theirs now. */
  split: boolean;
  terms: boolean;
  /** One key for one booking. The same details sent twice book once. */
  key: { of: string; id: string } | null;
}

export const nobody: Person = { name: "", age: "", gender: "" };
const empty: Draft = { trip: "", departure: "", count: 2, room: "twin", you: nobody, phone: "", others: [nobody], emergency: { name: "", phone: "", relation: "" }, whatsapp: false, insured: false, split: false, terms: false, key: null };

export const draftStore = createStore<Draft>(empty);
export const change = (patch: Partial<Draft>) => draftStore.set((d) => ({ ...d, ...patch }));
export const forgetDraft = () => draftStore.set(empty);

/** A different trip starts a new booking, but people keep what they typed about themselves. */
export function startDraft(trip: string, departure: string) {
  const d = draftStore.get();
  if (d.trip === trip && d.departure === departure) return;
  draftStore.set(d.trip === trip ? { ...d, departure, terms: false } : { ...d, trip, departure, room: "twin", insured: false, split: false, terms: false });
}

/** Keeps one form a traveller, without losing the ones already filled when the count goes down and up again. */
export function setCount(count: number) {
  draftStore.set((d) => ({ ...d, count, others: d.others.length >= count - 1 ? d.others : [...d.others, ...Array.from({ length: count - 1 - d.others.length }, () => nobody)] }));
}

export function keyFor(of: string): string {
  const now = draftStore.get().key;
  if (now?.of === of) return now.id;
  const id = Crypto.randomUUID();
  change({ key: { of, id } });
  return id;
}

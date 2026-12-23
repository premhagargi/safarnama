import type { OriginCity } from "@/data/types";
import { createStore } from "./store";

const CITIES: OriginCity[] = ["delhi", "mumbai", "bengaluru", "hyderabad", "kolkata"];

/** The city the guest leaves from. Null until they pick one; the app then shows Mumbai and says so. */
export const cityStore = createStore<OriginCity | null>(null, {
  key: "oxd.city",
  read: (raw) => CITIES.find((c) => c === raw) ?? null,
});

/** The first screen shows once, whatever the guest does with it. */
export const welcomedStore = createStore(false, { key: "oxd.welcomed", read: (raw) => raw === true });

export const DEFAULT_CITY: OriginCity = "mumbai";
export const useCity = (): OriginCity => cityStore.useValue() ?? DEFAULT_CITY;

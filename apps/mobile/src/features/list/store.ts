import { createStore, type Store } from "~/lib/store";
import { PLAIN, type Kind, type ListFilter } from "./filter";

/** One filter for each list, so the sheet and the list under it always agree. Gone when the app closes. */
const stores: Record<Kind, Store<ListFilter>> = { tour: createStore(PLAIN), vacation: createStore(PLAIN), all: createStore(PLAIN) };
export const filterStore = (kind: Kind) => stores[kind];
export const isKind = (raw: string | undefined): raw is Kind => raw === "tour" || raw === "vacation" || raw === "all";

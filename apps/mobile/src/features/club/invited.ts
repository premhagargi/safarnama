import { createStore } from "~/lib/store";

/** They asked from this phone, so we don't ask them to ask again. */
export const invitedStore = createStore(false, { key: "oxd.club.asked", read: (raw) => raw === true });

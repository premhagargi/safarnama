import { router } from "expo-router";

/** Something that can't be undone, put to the guest once, in plain words. */
export interface Sure {
  title: string;
  text: string;
  /** Says what happens: "Delete the passport", never "OK". */
  yes: string;
  busy: string;
  no: string;
  run: () => Promise<void>;
  /** Said once it's done, like "Riya is removed". */
  done?: string;
}

let asked: Sure | null = null;
export const askedSure = () => asked;

export function sure(ask: Sure) {
  asked = ask;
  router.push("/sure");
}

import { forgetDraft } from "~/features/book/draft";
import { forgetSaved } from "./savedSync";
import { signOut } from "./session";

/** Signing out leaves nothing of this guest's on the phone. */
export async function leaveAccount() {
  forgetDraft();
  forgetSaved();
  await signOut();
}

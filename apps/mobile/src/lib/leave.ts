import { forgetDraft } from "~/features/book/draft";
import { forgetPhone } from "~/features/notify/notify";
import { invitedStore } from "~/features/club/invited";
import { forgetSaved } from "./savedSync";
import { signOut } from "./session";

/** Signing out leaves nothing of this guest's on the phone. */
export async function leaveAccount() {
  forgetDraft();
  forgetSaved();
  invitedStore.set(false);
  await forgetPhone();
  await signOut();
}

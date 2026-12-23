import * as Clipboard from "expo-clipboard";
import * as Linking from "expo-linking";
import { toast } from "~/ui/toast";
import { PHONE } from "./site";

/** Opens the phone with the team's number filled in. A device that can't call gets the number copied instead. */
export async function call() {
  try {
    await Linking.openURL(`tel:${PHONE.dial}`);
  } catch {
    await Clipboard.setStringAsync(PHONE.display).catch(() => {});
    toast(`${PHONE.display} is copied. This device can’t make calls.`);
  }
}

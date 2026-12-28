import * as Clipboard from "expo-clipboard";
import { haptic } from "./haptics";
import { toast } from "~/ui/toast";

/** Copies and says so. When the phone won't, it says that instead. */
export function copyText(text: string, what: string) {
  void Clipboard.setStringAsync(text)
    .then(() => {
      haptic.done();
      toast(`${what} copied`);
    })
    .catch(() => toast(`We couldn’t copy it. Press and hold the ${what.toLowerCase()} to copy it yourself.`));
}

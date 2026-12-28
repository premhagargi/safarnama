import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { router } from "expo-router";
import { Linking, Platform } from "react-native";
import { parseMessage } from "./bridge";
import { getState, setState } from "./store";

/** Messages any page can send, handled the same wherever they come from. */
export function handleMessage(raw: string) {
  const m = parseMessage(raw);
  if (!m) return;
  switch (m.type) {
    case "session": {
      const was = getState().session;
      if (m.signedIn && m.email) {
        if (was.state !== "in" || was.email !== m.email) {
          setState({ session: { state: "in", email: m.email, name: m.name ?? null, role: m.role ?? "ADMIN" } });
        }
      } else if (was.state !== "out") {
        setState({ session: { state: "out" }, counts: {}, overlay: false });
      }
      return;
    }
    case "counts":
      setState({ counts: m.counts });
      return;
    case "theme":
      if (getState().theme !== m.theme) setState({ theme: m.theme });
      return;
    case "overlay":
      if (getState().overlay !== m.open) setState({ overlay: m.open });
      return;
    case "open-external":
      void Linking.openURL(m.url).catch(() => {});
      return;
    case "open-app-settings":
      router.push("/settings");
      return;
    case "file":
      void shareFile(m.name, m.mime, m.base64);
      return;
    default:
      return;
  }
}

/** CSV exports, scans and visas: saved to the phone, then the share sheet (save, open, send). */
async function shareFile(name: string, mime: string, base64: string) {
  const safe = name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "file";
  if (Platform.OS === "web") {
    const a = document.createElement("a");
    a.href = `data:${mime};base64,${base64}`;
    a.download = safe;
    a.click();
    return;
  }
  const uri = `${FileSystem.cacheDirectory}${safe}`;
  await FileSystem.writeAsStringAsync(uri, base64, { encoding: FileSystem.EncodingType.Base64 });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: safe });
}

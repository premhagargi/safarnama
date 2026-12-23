import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Writes a small file and opens the phone's share sheet for it. The app's own copy goes once that closes. */
export async function shareText(name: string, mimeType: string, text: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  try {
    await Sharing.shareAsync(file.uri, { mimeType });
  } finally {
    file.delete();
  }
}

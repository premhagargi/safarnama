import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/**
 * Hands a text file to the phone's share sheet. The file stays in the app's own cache
 * until the next one replaces it: the app it goes to may read it after the sheet has closed.
 */
export async function shareText(name: string, mimeType: string, text: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType });
}

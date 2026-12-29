import { Directory } from "expo-file-system";
import { Platform } from "react-native";
import { shareText } from "./shareText";

export type Saved = "saved" | "shared" | "cancelled";

/**
 * Puts a text file on the phone. Android asks once which folder (Downloads is the usual
 * pick) and writes it there. iPhone has no open downloads folder, so its own sheet
 * opens, where Save to Files is the first choice.
 */
export async function saveText(name: string, mimeType: string, text: string): Promise<Saved> {
  if (Platform.OS !== "android") {
    await shareText(name, mimeType, text);
    return "shared";
  }
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch {
    // They backed out of the folder picker.
    return "cancelled";
  }
  const file = folder.createFile(name, mimeType);
  file.write(text);
  return "saved";
}

import { shareText } from "./shareText";

export type Saved = "saved" | "shared" | "cancelled";

/** In a browser the file simply downloads. */
export async function saveText(name: string, mimeType: string, text: string): Promise<Saved> {
  await shareText(name, mimeType, text);
  return "saved";
}

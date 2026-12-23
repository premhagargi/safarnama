/** Photos and files a guest picks: chosen, made small enough to send, and cleared from the app's own space afterwards. */
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { MAX_FILE_BYTES } from "@/lib/documents/rules";

export interface Picked {
  uri: string;
  name: string;
  mime: string;
  size: number;
}
export class PickError extends Error {}

const LONGEST = 2200;
const LIGHT = MAX_FILE_BYTES / 2;

/** Phone photos are often over the limit. Large ones are made smaller, and every type a phone uses becomes a JPEG. */
async function shrink(a: { uri: string; width: number; height: number; mimeType?: string; fileSize?: number }): Promise<Picked> {
  const plain = a.mimeType === "image/jpeg" || a.mimeType === "image/png";
  if (plain && a.fileSize && a.fileSize <= LIGHT) return { uri: a.uri, name: a.mimeType === "image/png" ? "photo.png" : "photo.jpg", mime: a.mimeType as string, size: a.fileSize };
  const work = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > LONGEST) work.resize(a.width >= a.height ? { width: LONGEST } : { height: LONGEST });
  const image = await work.renderAsync();
  const out = await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  drop(a.uri);
  return { uri: out.uri, name: "photo.jpg", mime: "image/jpeg", size: await sizeOf(out.uri) };
}

async function sizeOf(uri: string): Promise<number> {
  if (Platform.OS === "web") return (await (await fetch(uri)).blob()).size;
  return new File(uri).size;
}

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, exif: false };

/** Null when the guest closes the camera or the picker. */
export async function takePhoto(): Promise<Picked | null> {
  const may = await ImagePicker.requestCameraPermissionsAsync();
  if (!may.granted) throw new PickError(may.canAskAgain ? "We need the camera for this. Or choose a photo you already have." : "The camera is off for this app. Turn it on in your phone’s settings, or choose a photo.");
  const r = await ImagePicker.launchCameraAsync(OPTIONS);
  return r.canceled || !r.assets[0] ? null : shrink(r.assets[0]);
}

export async function choosePhoto(): Promise<Picked | null> {
  const r = await ImagePicker.launchImageLibraryAsync(OPTIONS);
  return r.canceled || !r.assets[0] ? null : shrink(r.assets[0]);
}

export async function chooseFile(): Promise<Picked | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/jpeg", "image/png"], copyToCacheDirectory: true, multiple: false });
  const f = r.canceled ? null : r.assets[0];
  if (!f) return null;
  const size = f.size ?? (await sizeOf(f.uri));
  if (size > MAX_FILE_BYTES) {
    drop(f.uri);
    throw new PickError("That file is over 3.5 MB. Choose a smaller one, or a photo of it.");
  }
  return { uri: f.uri, name: f.name, mime: f.mimeType ?? "application/pdf", size };
}

/** Deletes the app's own copy. The guest's original is never touched, and a copy already gone is fine. */
export function drop(uri: string | undefined) {
  if (!uri || Platform.OS === "web") return;
  try {
    const file = new File(uri);
    if (uri.includes("/cache") || uri.includes("/Caches")) file.delete();
  } catch {
    // The phone clears this space by itself too.
  }
}

/** Adds a file to a form the way each platform sends one. */
export async function attach(form: FormData, key: string, file: Pick<Picked, "uri" | "name" | "mime">) {
  if (Platform.OS === "web") form.append(key, await (await fetch(file.uri)).blob(), file.name);
  else form.append(key, { uri: file.uri, name: file.name, type: file.mime } as unknown as Blob);
}

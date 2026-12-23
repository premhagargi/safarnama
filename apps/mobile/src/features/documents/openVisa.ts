import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { apiUrl, ApiError, authHeaders } from "~/lib/api";
import { drop } from "./files";

/** Brings the approved visa to the phone and hands it to the guest's own viewer or files. */
export async function openVisa(bookingNumber: string, index: number) {
  const dir = new Directory(Paths.cache, "visa");
  if (!dir.exists) dir.create();
  let file: File;
  try {
    file = await File.downloadFileAsync(apiUrl(`/api/documents/${encodeURIComponent(bookingNumber)}/visa/${index}`), dir, { headers: await authHeaders(), idempotent: true });
  } catch {
    throw new ApiError("We couldn’t fetch the visa. Check your connection and try again.", 0);
  }
  await Sharing.shareAsync(file.uri);
  drop(file.uri);
}

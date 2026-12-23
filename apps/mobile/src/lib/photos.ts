import type { CataloguePhoto } from "@/data/catalogue-types";
import { SITE_URL } from "./site";

/** The smallest file that still looks sharp at `width` points on this screen. */
export function photoUrl(photo: Pick<CataloguePhoto, "src" | "widths">, width: number, scale = 1): string {
  const need = Math.round(width * scale);
  if (photo.src.startsWith("https://images.unsplash.com/")) {
    // This host resizes on request. Steps keep the phone from storing near copies.
    const step = [160, 320, 640, 1080, 1600, 2000].find((w) => w >= need) ?? 2000;
    const [base = "", query = ""] = photo.src.split("?");
    const kept = query.split("&").filter((q) => q && !/^(w|auto|fm)=/.test(q));
    return `${base}?${[...kept, "fm=webp", `w=${step}`].join("&")}`;
  }
  const size = photo.widths.find((w) => w >= need) ?? photo.widths[photo.widths.length - 1];
  const file = size ? photo.src.replace(/\.(jpe?g|png)$/i, `-${size}.webp`) : photo.src;
  return `${SITE_URL}${file}`;
}

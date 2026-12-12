/** Shared shapes for uploaded assets, used by the routes and the client. */
import type { Asset } from "@prisma/client";
import { ASSET_PURPOSES, IMAGE_TYPES } from "./r2";

export const UPLOAD_LIMITS = {
  types: Object.keys(IMAGE_TYPES),
  purposes: Object.fromEntries(Object.entries(ASSET_PURPOSES).map(([k, v]) => [k, { maxBytes: v.maxBytes }])),
  maxDimension: 20000,
};

export type AssetView = {
  id: string;
  purpose: string;
  url: string;
  contentType: string;
  size: number;
  width: number | null;
  height: number | null;
  name: string | null;
  status: "PENDING" | "READY";
  createdAt: string;
};

export function toAssetView(a: Asset): AssetView {
  return {
    id: a.id,
    purpose: a.purpose,
    url: a.url,
    contentType: a.contentType,
    size: a.size,
    width: a.width,
    height: a.height,
    name: a.originalName,
    status: a.status,
    createdAt: a.createdAt.toISOString(),
  };
}

/** A positive whole number no larger than max, or null. */
export function dimension(v: unknown, max = UPLOAD_LIMITS.maxDimension): number | null {
  return typeof v === "number" && Number.isInteger(v) && v > 0 && v <= max ? v : null;
}

/** File names are shown to staff only; keep them short and printable. */
export function cleanName(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
  return s || null;
}

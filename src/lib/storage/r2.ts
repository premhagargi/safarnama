/**
 * Cloudflare R2 storage for files the team uploads: newsletter images now;
 * itinerary photos, review photos and the rest later (add a purpose below).
 *
 * Uploads go straight from the browser to R2 with a presigned PUT that is
 * locked to one key, one content type and one exact size, valid for five
 * minutes. Our server never streams the bytes, so Vercel's body limit doesn't
 * apply. The CDN serves the result from R2_PUBLIC_URL.
 *
 * Environment (set in Vercel and .env, never in code or chat):
 *   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL
 */
import crypto from "crypto";
import { presignUrl, signedHeaders, uriEncode, type Credentials } from "./sigv4";

export const ASSET_PURPOSES = {
  newsletter: { folder: "newsletters", maxBytes: 5 * 1024 * 1024 },
  itinerary: { folder: "itineraries", maxBytes: 10 * 1024 * 1024 },
  review: { folder: "reviews", maxBytes: 8 * 1024 * 1024 },
} as const;
export type AssetPurpose = keyof typeof ASSET_PURPOSES;

/** Raster images only. SVG is refused: it can carry script. */
export const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" } as const;
export type ImageType = keyof typeof IMAGE_TYPES;

type R2Config = Credentials & { accountId: string; bucket: string; publicUrl: string; host: string };

export function r2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET?.trim();
  const publicUrl = process.env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) return null;
  if (!/^https:\/\//.test(publicUrl)) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl, host: `${accountId}.r2.cloudflarestorage.com` };
}

export function isPurpose(v: unknown): v is AssetPurpose {
  return typeof v === "string" && v in ASSET_PURPOSES;
}

export function isImageType(v: unknown): v is ImageType {
  return typeof v === "string" && v in IMAGE_TYPES;
}

/** folder/YYYY/MM/<random>.<ext>: unguessable, never overwrites, sorts by month. */
export function newObjectKey(purpose: AssetPurpose, type: ImageType, now = new Date()): string {
  const month = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  return `${ASSET_PURPOSES[purpose].folder}/${month}/${crypto.randomBytes(12).toString("base64url")}.${IMAGE_TYPES[type]}`;
}

const objectPath = (c: R2Config, key: string) => `/${uriEncode(c.bucket)}/${uriEncode(key, true)}`;

export function publicUrlFor(c: R2Config, key: string): string {
  return `${c.publicUrl}/${uriEncode(key, true)}`;
}

export function presignUpload(c: R2Config, key: string, contentType: ImageType, size: number, now = new Date()) {
  const url = presignUrl({
    method: "PUT",
    host: c.host,
    path: objectPath(c, key),
    headers: { "content-type": contentType, "content-length": String(size) },
    region: "auto",
    service: "s3",
    now,
    expiresSeconds: 300,
    credentials: c,
  });
  return { url, headers: { "Content-Type": contentType }, expiresAt: new Date(now.getTime() + 300_000).toISOString() };
}

/** Confirms an upload landed: the object exists with the size and type we signed for. */
export async function headObject(c: R2Config, key: string): Promise<{ size: number; contentType: string | null } | null> {
  const path = objectPath(c, key);
  const headers = signedHeaders({ method: "HEAD", host: c.host, path, region: "auto", service: "s3", now: new Date(), credentials: c });
  const res = await fetch(`https://${c.host}${path}`, { method: "HEAD", headers, signal: AbortSignal.timeout(10_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`R2 answered ${res.status}`);
  return { size: Number(res.headers.get("content-length") ?? 0), contentType: res.headers.get("content-type") };
}

/** Removes an object. R2 answers 204 whether or not it existed, so repeating is harmless. */
export async function deleteObject(c: R2Config, key: string): Promise<void> {
  const path = objectPath(c, key);
  const headers = signedHeaders({ method: "DELETE", host: c.host, path, region: "auto", service: "s3", now: new Date(), credentials: c });
  const res = await fetch(`https://${c.host}${path}`, { method: "DELETE", headers, signal: AbortSignal.timeout(10_000) });
  if (!res.ok && res.status !== 404) throw new Error(`R2 answered ${res.status}`);
}

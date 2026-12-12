"use client";

/**
 * Uploads one image to R2 the way the server expects:
 *   1. check type and size here, so a wrong file fails at once
 *   2. read its width and height (the editor reserves the right box, no jump)
 *   3. reserve the upload (POST, one idempotency key per file)
 *   4. PUT the bytes straight to R2 with progress
 *   5. ask the server to confirm it landed
 *
 * A retry reuses the reservation while its URL is still valid, so a flaky
 * connection never leaves a trail of half-made assets. Cancel aborts the PUT.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import type { AssetView } from "./assets";

export type UploadPurpose = "newsletter" | "itinerary" | "review";

export type UploadState =
  | { phase: "idle" }
  | { phase: "preparing"; preview: string; name: string }
  | { phase: "uploading"; preview: string; name: string; progress: number }
  | { phase: "finishing"; preview: string; name: string }
  | { phase: "done"; asset: AssetView }
  | { phase: "error"; message: string; preview?: string; name?: string; canRetry: boolean };

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES: Record<UploadPurpose, number> = { newsletter: 5 << 20, itinerary: 10 << 20, review: 8 << 20 };

type Reservation = { asset: AssetView; upload: { url: string; headers: Record<string, string>; expiresAt: string } };

export function checkImageFile(file: File, purpose: UploadPurpose): string | null {
  if (!TYPES.includes(file.type)) return "Use a JPG, PNG, WebP or GIF image.";
  if (file.size === 0) return "That file is empty.";
  if (file.size > MAX_BYTES[purpose]) return `Images can be up to ${MAX_BYTES[purpose] >> 20} MB. This one is ${(file.size / 1048576).toFixed(1)} MB.`;
  return null;
}

async function readDimensions(file: File, url: string): Promise<{ width?: number; height?: number }> {
  try {
    if (typeof createImageBitmap === "function") {
      const bmp = await createImageBitmap(file);
      const out = { width: bmp.width, height: bmp.height };
      bmp.close();
      return out;
    }
  } catch {
    /* fall through to <img> */
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({});
    img.src = url;
  });
}

function putWithProgress(r: Reservation, file: File, onProgress: (p: number) => void, xhrRef: { current: XMLHttpRequest | null }) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("PUT", r.upload.url);
    for (const [k, v] of Object.entries(r.upload.headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`storage ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.onabort = () => reject(new DOMException("cancelled", "AbortError"));
    xhr.timeout = 120_000;
    xhr.ontimeout = () => reject(new Error("timeout"));
    xhr.send(file);
  });
}

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useImageUpload(purpose: UploadPurpose, onDone?: (asset: AssetView) => void) {
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const xhr = useRef<XMLHttpRequest | null>(null);
  const job = useRef<{ file: File; preview: string; key: string; reservation?: Reservation; dims?: { width?: number; height?: number } } | null>(null);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => () => {
    xhr.current?.abort();
    if (job.current) URL.revokeObjectURL(job.current.preview);
  }, []);

  const run = useCallback(async () => {
    const j = job.current;
    if (!j) return;
    const { file, preview } = j;
    const name = file.name;
    try {
      setState({ phase: "preparing", preview, name });
      j.dims ??= await readDimensions(file, preview);
      const fresh = j.reservation && Date.parse(j.reservation.upload.expiresAt) - Date.now() > 30_000;
      if (!fresh) {
        if (j.reservation) j.key = newKey(); // old URL expired: new intent, new reservation
        j.reservation = await api<Reservation>("/api/admin/uploads", {
          body: { purpose, contentType: file.type, size: file.size, name, ...j.dims },
          idempotencyKey: j.key,
        });
      }
      const r = j.reservation!;
      setState({ phase: "uploading", preview, name, progress: 0 });
      await putWithProgress(r, file, (p) => setState({ phase: "uploading", preview, name, progress: p }), xhr);
      setState({ phase: "finishing", preview, name });
      let done: { asset: AssetView } | null = null;
      for (let attempt = 0; attempt < 3 && !done; attempt++) {
        try {
          done = await api<{ asset: AssetView }>(`/api/admin/uploads/${r.asset.id}/complete`, { method: "POST" });
        } catch (e) {
          if (attempt === 2 || !(e instanceof ApiError) || ![409, 502, 0, 408].includes(e.status)) throw e;
          await new Promise((res) => setTimeout(res, 600 * (attempt + 1)));
        }
      }
      setState({ phase: "done", asset: done!.asset });
      onDoneRef.current?.(done!.asset);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") {
        setState({ phase: "idle" });
        return;
      }
      const message =
        e instanceof ApiError
          ? e.message
          : e instanceof Error && e.message.startsWith("storage 403")
            ? "Storage refused the upload. The bucket's CORS rule may be missing."
            : "The upload didn't finish. Check your connection and try again.";
      const canRetry = !(e instanceof ApiError && [413, 422, 503].includes(e.status));
      setState({ phase: "error", message, preview, name, canRetry });
    }
  }, [purpose]);

  const start = useCallback(
    (file: File) => {
      const problem = checkImageFile(file, purpose);
      if (problem) {
        setState({ phase: "error", message: problem, name: file.name, canRetry: false });
        return;
      }
      xhr.current?.abort();
      if (job.current) URL.revokeObjectURL(job.current.preview);
      job.current = { file, preview: URL.createObjectURL(file), key: newKey() };
      void run();
    },
    [purpose, run]
  );

  const cancel = useCallback(() => xhr.current?.abort(), []);
  const retry = useCallback(() => void run(), [run]);
  const reset = useCallback(() => {
    xhr.current?.abort();
    setState({ phase: "idle" });
  }, []);

  return { state, start, cancel, retry, reset };
}

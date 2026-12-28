import { ApiError } from "@/lib/client-api";
import { isInAdminApp, sendFileToApp } from "@/lib/admin/app/app-mode";

/**
 * Download a file from an admin endpoint (CSV exports) through fetch, so a
 * failure (signed out, server error, timeout) can be shown as a message
 * instead of the browser saving an error page as "export.csv".
 * Resolves with the saved file's name.
 */
export async function downloadFromApi(url: string, fallbackName: string, timeoutMs = 60_000): Promise<string> {
  let res: Response;
  try {
    res = await fetch(url, { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    const timedOut = e instanceof DOMException && e.name === "TimeoutError";
    throw new ApiError(
      timedOut
        ? "The export took more than a minute. Narrow the filters, or try again in a moment."
        : "We couldn't reach the server. Check your connection and try again.",
      timedOut ? 408 : 0,
      timedOut ? "TIMEOUT" : "NETWORK"
    );
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string; code?: string } | null;
    throw new ApiError(body?.error ?? "", res.status, body?.code);
  }
  const blob = await res.blob();
  const name = /filename="?([^";]+)"?/i.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? fallbackName;
  if (isInAdminApp()) {
    await sendFileToApp(blob, name);
    return name;
  }
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some browsers read the blob after click() returns; free it a moment later.
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
  return name;
}

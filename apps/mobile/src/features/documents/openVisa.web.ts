import { apiUrl, ApiError, authHeaders } from "~/lib/api";

export async function openVisa(bookingNumber: string, index: number) {
  const res = await fetch(apiUrl(`/api/documents/${encodeURIComponent(bookingNumber)}/visa/${index}`), { headers: await authHeaders(), credentials: "omit" });
  if (!res.ok) throw new ApiError("We couldn’t fetch the visa. Try again.", res.status);
  window.open(URL.createObjectURL(await res.blob()), "_blank");
}

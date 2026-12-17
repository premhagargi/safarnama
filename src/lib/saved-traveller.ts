/**
 * ID details on a saved traveller: encrypted on the way in, and only the last
 * four characters on the way out. Aadhaar is not accepted or returned.
 */
import type { NextResponse } from "next/server";
import type { SavedTraveller } from "@prisma/client";
import { err, type ApiError } from "@/lib/api";
import { last4, openText, piiReady, sealText } from "@/lib/pii";
import { DOC_TYPES } from "@/lib/documents/rules";

const context = (userId: string) => `traveller:${userId}`;
const ALLOWED = new Set<string>(DOC_TYPES.map((t) => t.value));

type IdFields = { ok: true; data: { idType?: string | null; idNumber?: string | null } } | { ok: false; response: NextResponse<ApiError> };

/** A missing `idNumber` leaves the saved one alone; an empty one removes it. */
export function idFields(body: Record<string, unknown>, userId: string): IdFields {
  if (body.idNumber === undefined) return { ok: true, data: {} };
  const number = String(body.idNumber ?? "").replace(/[\s-]+/g, "").toUpperCase();
  if (!number) return { ok: true, data: { idType: null, idNumber: null } };
  const type = String(body.idType ?? "").trim().toUpperCase();
  if (/^\d{12}$/.test(number) || type === "AADHAAR") return { ok: false, response: err("We don't store Aadhaar numbers. Use a passport, voter ID or licence.", 400) };
  if (!ALLOWED.has(type)) return { ok: false, response: err("Choose the ID type.", 400) };
  if (!/^[A-Z0-9/]{5,20}$/.test(number)) return { ok: false, response: err("Enter a valid ID number.", 400) };
  if (!piiReady()) return { ok: false, response: err("We can't save ID numbers just now. Leave it empty and save the rest.", 503) };
  return { ok: true, data: { idType: type, idNumber: sealText(number, context(userId)) } };
}

export function publicTraveller(t: SavedTraveller) {
  const { idNumber, ...rest } = t;
  let idLast4: string | null = null;
  if (idNumber && ALLOWED.has(t.idType ?? "")) {
    try {
      idLast4 = last4(openText(idNumber, context(t.userId)));
    } catch {
      idLast4 = "????"; // saved with a key this server no longer has
    }
  }
  return { ...rest, idType: idLast4 ? t.idType : null, idLast4 };
}

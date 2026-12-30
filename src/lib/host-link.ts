/**
 * The host's private page for one departure: /host/<token>/. The token names the
 * departure and its link version (HostLink); changing the host or pressing
 * "Replace link" in the CRM makes older links stop working. It also closes three
 * days after the trip ends.
 */
import jwt from "jsonwebtoken";
import { getJwtSecret } from "@/lib/auth";

type HostClaims = { typ: "host"; dep: string; v: number };

export const HOST_LINK_GRACE_DAYS = 3;

/** End of the third day after the trip, in India. */
export function hostLinkClosesAt(tripEnd: string): number {
  const end = Date.parse(`${tripEnd}T23:59:59+05:30`);
  return Math.floor(end / 1000) + HOST_LINK_GRACE_DAYS * 86_400;
}

export function signHostToken(departureId: string, version: number, tripEnd: string): string {
  const claims: HostClaims = { typ: "host", dep: departureId, v: version };
  return jwt.sign({ ...claims, exp: hostLinkClosesAt(tripEnd) }, getJwtSecret()).replaceAll(".", "~");
}

export function readHostToken(token: string): { departureId: string; version: number } | null {
  try {
    const p = jwt.verify(decodeURIComponent(token).replaceAll("~", "."), getJwtSecret()) as Partial<HostClaims>;
    return p.typ === "host" && typeof p.dep === "string" && typeof p.v === "number" ? { departureId: p.dep, version: p.v } : null;
  } catch {
    return null;
  }
}

export const hostPath = (token: string) => `/host/${token}/`;

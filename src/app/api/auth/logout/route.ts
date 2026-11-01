/**
 * POST /api/auth/logout
 * Clears the oxd_token cookie.
 */
import { NextResponse } from "next/server";
import { buildLogoutCookie } from "@/lib/auth";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = ok({ loggedOut: true });
  res.headers.set("Set-Cookie", buildLogoutCookie());
  return res;
}

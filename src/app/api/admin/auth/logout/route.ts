/** POST /api/admin/auth/logout: clears the CRM cookie only. */
import { buildAdminLogoutCookie } from "@/lib/auth";
import { ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function POST() {
  const res = ok({ loggedOut: true });
  res.headers.set("Set-Cookie", buildAdminLogoutCookie());
  return res;
}

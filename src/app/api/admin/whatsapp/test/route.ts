/**
 * POST /api/admin/whatsapp/test   { number: <index into WHATSAPP_TEST_NUMBERS> }
 * Sends Meta's hello_world to one of your own test numbers. Never to a guest:
 * the number comes from the environment, not the request.
 */
import { NextRequest } from "next/server";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { err, ok, serverError } from "@/lib/api";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { testNumbers, whatsappMode } from "@/lib/whatsapp/config";
import { sendTestMessage } from "@/lib/whatsapp/outbox";
import { toMessageView } from "@/lib/whatsapp/view";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;
  const body = (await req.json().catch(() => null)) as { number?: unknown } | null;
  const key = readIdempotencyKey(req.headers);

  return withIdempotency(
    { prisma, scope: "admin.whatsapp.test", key, userId: admin.id, body: body ?? {}, required: true },
    async () => {
      if (whatsappMode() === "sandbox") return err("Add the WhatsApp access token and phone number ID first.", 409, "NOT_CONFIGURED");
      const numbers = testNumbers();
      const index = typeof body?.number === "number" ? body.number : -1;
      const phone = Number.isInteger(index) ? numbers[index] : undefined;
      if (!phone) return err("Pick one of your test numbers.", 400);
      try {
        const row = await sendTestMessage(prisma, phone, `${admin.id}:${key}`);
        return ok({ message: toMessageView(row) });
      } catch (e) {
        console.error("[admin/whatsapp/test]", e);
        return serverError(publicErrorMessage(e, "Couldn't send the test message."));
      }
    }
  );
}

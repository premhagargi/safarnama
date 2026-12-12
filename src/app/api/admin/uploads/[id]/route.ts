/**
 * DELETE /api/admin/uploads/[id]
 * Removes an image from storage and the library. Refused while a newsletter
 * still uses it, because sent emails and drafts would show a broken image.
 * Deleting twice is harmless: the second call answers 404.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { deleteObject, r2Config } from "@/lib/storage/r2";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  const { id } = await params;
  try {
    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset) return notFound("Upload not found");

    const users = await prisma.$queryRaw<{ name: string }[]>`
      SELECT name FROM "Newsletter" WHERE strpos(blocks::text, ${asset.url}) > 0 LIMIT 3`;
    if (users.length > 0) {
      return err(`Still used in ${users.map((u) => `"${u.name}"`).join(", ")}`, 409, "IN_USE");
    }

    const config = r2Config();
    if (config) {
      try {
        await deleteObject(config, asset.key);
      } catch (e) {
        console.error("[admin/uploads DELETE] r2", e);
        return err("Couldn't reach image storage. Try again.", 502, "STORAGE_UNREACHABLE");
      }
    }
    await prisma.asset.delete({ where: { id } });
    return ok({ id });
  } catch (e) {
    console.error("[admin/uploads DELETE]", e);
    return serverError(publicErrorMessage(e, "Couldn't delete the image"));
  }
}

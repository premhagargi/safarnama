/**
 * POST /api/admin/uploads/[id]/complete
 * Called after the browser's PUT. We look at the object in R2 ourselves and
 * only mark the asset READY if it is there with the size and type we signed
 * for. Calling it again on a READY asset returns it unchanged.
 */
import { NextRequest } from "next/server";
import { ok, err, notFound, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage } from "@/lib/admin/guard";
import { headObject, r2Config } from "@/lib/storage/r2";
import { toAssetView } from "@/lib/storage/assets";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  const { id } = await params;
  try {
    const asset = await prisma.asset.findUnique({ where: { id } });
    if (!asset) return notFound("Upload not found");
    if (asset.status === "READY") return ok({ asset: toAssetView(asset) });

    const config = r2Config();
    if (!config) return err("Image uploads aren't set up yet", 503, "STORAGE_NOT_CONFIGURED");

    let head: Awaited<ReturnType<typeof headObject>>;
    try {
      head = await headObject(config, asset.key);
    } catch (e) {
      console.error("[admin/uploads complete] head", e);
      return err("Couldn't reach image storage. Try again.", 502, "STORAGE_UNREACHABLE");
    }
    if (!head) return err("The image didn't arrive. Upload it again.", 409, "NOT_UPLOADED");
    if (head.size !== asset.size || (head.contentType && head.contentType !== asset.contentType)) {
      return err("The uploaded file doesn't match what was expected. Upload it again.", 409, "MISMATCH");
    }

    const ready = await prisma.asset.update({ where: { id }, data: { status: "READY" } });
    return ok({ asset: toAssetView(ready) });
  } catch (e) {
    console.error("[admin/uploads complete]", e);
    return serverError(publicErrorMessage(e, "Couldn't finish the upload"));
  }
}

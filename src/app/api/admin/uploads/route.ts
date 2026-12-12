/**
 * GET  /api/admin/uploads   Whether storage is set up, the limits, and the recent library.
 *      ?purpose=newsletter&page=1&limit=24
 * POST /api/admin/uploads   Reserve an upload. Returns a five-minute URL the
 *      browser PUTs the file to. Idempotency-Key required.
 *      { purpose, contentType, size, name?, width?, height? }
 */
import { NextRequest } from "next/server";
import { ok, err, serverError } from "@/lib/api";
import { requireAdmin, publicErrorMessage, parsePagination, pageMeta } from "@/lib/admin/guard";
import { readIdempotencyKey, withIdempotency } from "@/lib/idempotency";
import { ASSET_PURPOSES, isImageType, isPurpose, newObjectKey, presignUpload, publicUrlFor, r2Config } from "@/lib/storage/r2";
import { UPLOAD_LIMITS, cleanName, dimension, toAssetView } from "@/lib/storage/assets";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma } = guard;
  try {
    const sp = req.nextUrl.searchParams;
    const purpose = sp.get("purpose");
    const { page, limit, skip } = parsePagination(sp, { limit: 24, maxLimit: 60 });
    const where = { status: "READY" as const, ...(isPurpose(purpose) ? { purpose } : {}) };
    const [total, rows] = await Promise.all([
      prisma.asset.count({ where }),
      prisma.asset.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip, take: limit }),
    ]);
    return ok({ configured: r2Config() !== null, limits: UPLOAD_LIMITS, items: rows.map(toAssetView), pagination: pageMeta(total, page, limit) });
  } catch (e) {
    console.error("[admin/uploads GET]", e);
    return serverError(publicErrorMessage(e, "Couldn't load uploads"));
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { prisma, admin } = guard;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return err("Send the file details as JSON", 400, "INVALID_JSON");
  }

  const config = r2Config();
  if (!config) return err("Image uploads aren't set up yet. Paste an image link instead.", 503, "STORAGE_NOT_CONFIGURED");

  const { purpose, contentType, size } = body;
  if (!isPurpose(purpose)) return err("Unknown upload purpose", 422, "INVALID_PURPOSE");
  if (!isImageType(contentType)) return err("Use a JPG, PNG, WebP or GIF image", 422, "UNSUPPORTED_TYPE");
  const maxBytes = ASSET_PURPOSES[purpose].maxBytes;
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0) return err("The file is empty", 422, "INVALID_SIZE");
  if (size > maxBytes) return err(`Images can be up to ${Math.round(maxBytes / 1024 / 1024)} MB`, 413, "TOO_LARGE");

  const width = dimension(body.width);
  const height = dimension(body.height);
  const originalName = cleanName(body.name);

  return withIdempotency(
    { prisma, scope: "admin.upload.create", key: readIdempotencyKey(req.headers), userId: admin.id, body: { purpose, contentType, size, width, height, originalName }, required: true },
    async () => {
      try {
        const key = newObjectKey(purpose, contentType);
        const asset = await prisma.asset.create({
          data: { purpose, key, url: publicUrlFor(config, key), contentType, size, width, height, originalName, uploadedById: admin.id },
        });
        const upload = presignUpload(config, key, contentType, size);
        return ok({ asset: toAssetView(asset), upload: { method: "PUT", url: upload.url, headers: upload.headers, expiresAt: upload.expiresAt } }, 201);
      } catch (e) {
        console.error("[admin/uploads POST]", e);
        return serverError(publicErrorMessage(e, "Couldn't start the upload"));
      }
    }
  );
}

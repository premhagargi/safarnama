import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { signAdminToken, ADMIN_COOKIE_NAME } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { presignUrl } from "@/lib/storage/sigv4";
import { newObjectKey, presignUpload, r2Config } from "@/lib/storage/r2";
import { GET as listRoute, POST as reserveRoute } from "@/app/api/admin/uploads/route";
import { POST as completeRoute } from "@/app/api/admin/uploads/[id]/complete/route";
import { DELETE as deleteRoute } from "@/app/api/admin/uploads/[id]/route";

const prisma = getPrisma()!;
const ENV = {
  R2_ACCOUNT_ID: "acct123",
  R2_ACCESS_KEY_ID: "AKIDTEST",
  R2_SECRET_ACCESS_KEY: "secret-test",
  R2_BUCKET: "safarnama-media",
  R2_PUBLIC_URL: "https://cdn.test.local/",
};
let n = 0;
const key = () => `uptest-${Date.now()}-${n++}`;

function req(path: string, opts: { method?: string; body?: unknown; idem?: string; admin?: boolean } = {}) {
  const headers = new Headers({ "content-type": "application/json" });
  if (opts.admin !== false) headers.set("cookie", `${ADMIN_COOKIE_NAME}=${signAdminToken({ sub: "admin_1", role: "SUPER_ADMIN" })}`);
  if (opts.idem) headers.set("idempotency-key", opts.idem);
  return new NextRequest(new URL(`http://localhost:3000${path}`), {
    method: opts.method ?? "GET",
    headers,
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
}
const p = (id: string) => ({ params: Promise.resolve({ id }) });
const cleanup = () => prisma.asset.deleteMany({ where: { url: { startsWith: "https://cdn.test.local/" } } });

beforeAll(async () => {
  Object.assign(process.env, ENV);
  await cleanup();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
  for (const k of Object.keys(ENV)) delete process.env[k];
  await cleanup();
});

describe("SigV4 signing", () => {
  it("matches AWS's published presigned-URL example", () => {
    const url = presignUrl({
      method: "GET",
      host: "examplebucket.s3.amazonaws.com",
      path: "/test.txt",
      region: "us-east-1",
      service: "s3",
      now: new Date("2013-05-24T00:00:00Z"),
      expiresSeconds: 86400,
      credentials: { accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" },
    });
    expect(url).toMatch(/X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
  });

  it("locks an upload URL to one key, type and size for five minutes", () => {
    const c = r2Config()!;
    const k = newObjectKey("newsletter", "image/png", new Date("2026-12-12T00:00:00Z"));
    expect(k).toMatch(/^newsletters\/2026\/12\/[\w-]{16}\.png$/);
    const { url } = presignUpload(c, k, "image/png", 1234);
    const u = new URL(url);
    expect(u.host).toBe("acct123.r2.cloudflarestorage.com");
    expect(u.pathname).toBe(`/safarnama-media/${k}`);
    expect(u.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(u.searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;content-type;host");
  });
});

describe("upload routes", () => {
  it("needs an admin", async () => {
    const res = await reserveRoute(req("/api/admin/uploads", { method: "POST", body: {}, admin: false }));
    expect(res.status).toBe(401);
  });

  it("refuses the wrong type, an oversized file and SVG before issuing a URL", async () => {
    const bad = async (body: object) => (await reserveRoute(req("/api/admin/uploads", { method: "POST", body, idem: key() }))).status;
    expect(await bad({ purpose: "newsletter", contentType: "image/svg+xml", size: 10 })).toBe(422);
    expect(await bad({ purpose: "newsletter", contentType: "image/png", size: 6 << 20 })).toBe(413);
    expect(await bad({ purpose: "avatar", contentType: "image/png", size: 10 })).toBe(422);
  });

  it("says plainly when storage isn't set up", async () => {
    const saved = process.env.R2_BUCKET;
    delete process.env.R2_BUCKET;
    const res = await reserveRoute(req("/api/admin/uploads", { method: "POST", body: { purpose: "newsletter", contentType: "image/png", size: 10 }, idem: key() }));
    process.env.R2_BUCKET = saved;
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("STORAGE_NOT_CONFIGURED");
  });

  it("reserves once per idempotency key, confirms with R2 and then lists the image", async () => {
    const idem = key();
    const body = { purpose: "newsletter", contentType: "image/jpeg", size: 2048, name: "spiti.jpg", width: 1600, height: 1067 };
    const [a, b] = await Promise.all([
      reserveRoute(req("/api/admin/uploads", { method: "POST", body, idem })),
      reserveRoute(req("/api/admin/uploads", { method: "POST", body, idem })),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses[0]).toBe(201);
    expect([201, 409]).toContain(statuses[1]);
    const first = (await (a.status === 201 ? a : b).json()).data;
    expect(first.asset.status).toBe("PENDING");
    expect(first.asset.url).toMatch(/^https:\/\/cdn\.test\.local\/newsletters\/\d{4}\/\d{2}\/.+\.jpg$/);
    expect(await prisma.asset.count({ where: { id: first.asset.id } })).toBe(1);

    // Nothing in R2 yet.
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404 })));
    expect((await completeRoute(req("/x", { method: "POST" }), p(first.asset.id))).status).toBe(409);

    // A different size than we signed for.
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 200, headers: { "content-length": "99", "content-type": "image/jpeg" } })));
    expect((await completeRoute(req("/x", { method: "POST" }), p(first.asset.id))).status).toBe(409);

    // The real thing, signed with our credentials.
    const head = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 200, headers: { "content-length": "2048", "content-type": "image/jpeg" } }));
    vi.stubGlobal("fetch", head);
    const done = await completeRoute(req("/x", { method: "POST" }), p(first.asset.id));
    expect(done.status).toBe(200);
    expect((await done.json()).data.asset.status).toBe("READY");
    const auth = (head.mock.calls[0][1].headers as Record<string, string>).authorization;
    expect(auth).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDTEST\/\d{8}\/auto\/s3\/aws4_request/);

    // Completing again is a no-op that doesn't call R2.
    head.mockClear();
    expect((await completeRoute(req("/x", { method: "POST" }), p(first.asset.id))).status).toBe(200);
    expect(head).not.toHaveBeenCalled();

    const list = await (await listRoute(req("/api/admin/uploads?purpose=newsletter"))).json();
    expect(list.data.configured).toBe(true);
    expect(list.data.items.some((i: { id: string }) => i.id === first.asset.id)).toBe(true);
  });

  it("won't delete an image a newsletter still uses", async () => {
    const asset = await prisma.asset.create({
      data: { purpose: "newsletter", key: `newsletters/test/${key()}.png`, url: `https://cdn.test.local/${key()}.png`, contentType: "image/png", size: 10, status: "READY" },
    });
    const nl = await prisma.newsletter.create({
      data: { name: "VT upload use", subject: "s", createdById: "admin_1", updatedById: "admin_1", blocks: [{ id: "b1", type: "image", src: asset.url, alt: "", href: "", caption: "" }] },
    });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 204 })));
    expect((await deleteRoute(req("/x", { method: "DELETE" }), p(asset.id))).status).toBe(409);
    await prisma.newsletter.delete({ where: { id: nl.id } });
    expect((await deleteRoute(req("/x", { method: "DELETE" }), p(asset.id))).status).toBe(200);
    expect((await deleteRoute(req("/x", { method: "DELETE" }), p(asset.id))).status).toBe(404);
  });
});

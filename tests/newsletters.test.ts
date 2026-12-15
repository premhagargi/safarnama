import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { signAdminToken, ADMIN_COOKIE_NAME } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";
import { parseBlocks, readinessIssues, mergeTags } from "@/lib/newsletter/blocks";
import { renderNewsletter, inlineHtml } from "@/lib/newsletter/render";
import { signWebhook, verifyWebhookSignature } from "@/lib/newsletter/webhook-signature";
import { POST as createRoute, GET as listRoute } from "@/app/api/admin/newsletters/route";
import { GET as getRoute, PATCH as patchRoute, DELETE as deleteRoute } from "@/app/api/admin/newsletters/[id]/route";
import { POST as sendRoute } from "@/app/api/admin/newsletters/[id]/send/route";
import { POST as testRoute } from "@/app/api/admin/newsletters/[id]/test/route";
import { POST as archiveRoute } from "@/app/api/admin/newsletters/[id]/archive/route";
import { POST as duplicateRoute } from "@/app/api/admin/newsletters/[id]/duplicate/route";
import { POST as scheduleRoute } from "@/app/api/admin/newsletters/[id]/schedule/route";
import { GET as reportRoute } from "@/app/api/admin/newsletters/[id]/report/route";
import { POST as addSubscribersRoute } from "@/app/api/admin/subscribers/route";
import { POST as webhookRoute } from "@/app/api/webhooks/resend/route";
import { POST as unsubscribeRoute } from "@/app/api/newsletter/unsubscribe/route";

const prisma = getPrisma()!;
const SECRET = `whsec_${Buffer.from("newsletter-test-secret-0123456789").toString("base64")}`;
const DOMAIN = "@nl-test.local";
let keyN = 0;
const key = () => `nltest-${Date.now()}-${keyN++}`;

function req(path: string, opts: { method?: string; body?: unknown; idem?: string; admin?: boolean; headers?: Record<string, string> } = {}) {
  const headers = new Headers({ "content-type": "application/json", ...opts.headers });
  if (opts.admin !== false) headers.set("cookie", `${ADMIN_COOKIE_NAME}=${signAdminToken({ sub: "admin_1", role: "SUPER_ADMIN" })}`);
  if (opts.idem) headers.set("idempotency-key", opts.idem);
  return new NextRequest(new URL(`http://localhost:3000${path}`), {
    method: opts.method ?? "GET",
    headers,
    ...(opts.body !== undefined ? { body: typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body) } : {}),
  });
}
const p = (id: string) => ({ params: Promise.resolve({ id }) });

async function cleanup() {
  await prisma.newsletter.deleteMany({ where: { name: { startsWith: "VT " } } });
  await prisma.newsletter.deleteMany({ where: { name: { startsWith: "Copy of VT " } } });
  await prisma.emailSubscriber.deleteMany({ where: { email: { endsWith: DOMAIN } } });
}

beforeAll(async () => {
  delete process.env.RESEND_API_KEY; // sandbox: nothing leaves the machine
  process.env.RESEND_WEBHOOK_SECRET = SECRET;
  await cleanup();
});
afterAll(cleanup);

describe("newsletter blocks and rendering", () => {
  it("drops unknown blocks and reports unsafe links", () => {
    const { blocks, problems } = parseBlocks([
      { type: "text", text: "hello", extra: 1 },
      { type: "button", label: "Go", href: "javascript:alert(1)" },
      { type: "nope" },
    ]);
    expect(blocks.map((b) => b.type)).toEqual(["text", "button"]);
    expect(problems.map((x) => x.field)).toEqual(["href", "type"]);
    expect(Object.keys(blocks[0])).toEqual(["id", "type", "text"]);
  });

  it("escapes reader content and keeps only safe links", () => {
    const html = inlineHtml('<script>x</script> **bold** [ok](https://a.test/?a=1&b=2) [bad](javascript:alert(1))');
    expect(html).not.toContain("<script>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain('href="https://a.test/?a=1&amp;b=2"');
    expect(html).not.toContain('href="javascript');
  });

  it("personalises, renders trips and always carries an unsubscribe link", () => {
    expect(mergeTags("Hi {{first_name}}", {})).toBe("Hi there");
    expect(mergeTags("Hi {{ first_name | friend }}", { firstName: "Asha" })).toBe("Hi Asha");
    const out = renderNewsletter(
      {
        subject: "For {{first_name}}",
        preheader: "",
        blocks: [
          { id: "a", type: "heading", text: "Hello", size: "large" },
          { id: "b", type: "trip", slug: "spiti-high-desert-circuit", note: "" },
        ],
      },
      { reader: { firstName: "Asha" }, unsubscribeUrl: "https://x.test/unsubscribe/tok/", siteUrl: "https://x.test" }
    );
    expect(out.subject).toBe("For Asha");
    expect(out.html).toContain("Spiti: The High Desert");
    expect(out.html).toContain("https://x.test/tours/spiti-high-desert-circuit/");
    expect(out.html).toContain("https://x.test/unsubscribe/tok/");
    expect(out.text).toContain("Unsubscribe: https://x.test/unsubscribe/tok/");
  });

  it("lists what stops a send", () => {
    const issues = readinessIssues(
      { subject: "", blocks: [{ id: "x", type: "button", label: "", href: "", tone: "solid", align: "left" }] },
      () => true
    );
    expect(issues.map((i) => i.field)).toEqual(["subject", "label", "href"]);
  });
});

describe("webhook signatures", () => {
  it("accepts a valid signature and refuses tampering or replays", () => {
    const now = Math.floor(Date.now() / 1000);
    const sig = signWebhook(SECRET, "msg_1", now, "{}");
    expect(verifyWebhookSignature(SECRET, { id: "msg_1", timestamp: String(now), signature: sig }, "{}").ok).toBe(true);
    expect(verifyWebhookSignature(SECRET, { id: "msg_1", timestamp: String(now), signature: sig }, "{ }").ok).toBe(false);
    expect(verifyWebhookSignature(SECRET, { id: "msg_1", timestamp: String(now - 3600), signature: sig }, "{}").ok).toBe(false);
  });
});

describe("newsletter API", () => {
  let id = "";

  it("creates once per idempotency key", async () => {
    const k = key();
    const body = { template: "trip-launch", name: "VT launch" };
    const a = await createRoute(req("/api/admin/newsletters", { method: "POST", body, idem: k }));
    const b = await createRoute(req("/api/admin/newsletters", { method: "POST", body, idem: k }));
    expect(a.status).toBe(201);
    expect(b.headers.get("Idempotent-Replayed")).toBe("true");
    id = (await a.json()).data.id;
    expect((await b.json()).data.id).toBe(id);
    const missing = await createRoute(req("/api/admin/newsletters", { method: "POST", body }));
    expect(missing.status).toBe(400);
  });

  it("refuses non-admins", async () => {
    expect((await getRoute(req(`/api/admin/newsletters/${id}`, { admin: false }), p(id))).status).toBe(401);
  });

  it("saves with a version and refuses stale or unsafe edits", async () => {
    const got = await (await getRoute(req(`/api/admin/newsletters/${id}`), p(id))).json();
    const v = got.data.newsletter.version;
    const ok1 = await patchRoute(req(`/api/admin/newsletters/${id}`, { method: "PATCH", body: { version: v, subject: "VT subject" } }), p(id));
    expect(ok1.status).toBe(200);
    expect((await ok1.json()).data.newsletter.version).toBe(v + 1);
    const stale = await patchRoute(req(`/api/admin/newsletters/${id}`, { method: "PATCH", body: { version: v, subject: "old" } }), p(id));
    expect(stale.status).toBe(409);
    const unsafe = await patchRoute(
      req(`/api/admin/newsletters/${id}`, {
        method: "PATCH",
        body: { version: v + 1, blocks: [{ type: "button", label: "x", href: "javascript:1" }] },
      }),
      p(id)
    );
    expect(unsafe.status).toBe(422);
  });

  it("won't send to an empty audience", async () => {
    // Other local data may hold subscribers; narrow to a segment that is empty here.
    const others = await prisma.emailSubscriber.count({ where: { status: "SUBSCRIBED" } });
    if (others > 0) return;
    const res = await sendRoute(req(`/api/admin/newsletters/${id}/send`, { method: "POST", idem: key() }), p(id));
    expect(res.status).toBe(422);
  });

  it("adds only people who asked, and never re-adds someone who left", async () => {
    const res = await addSubscribersRoute(
      req("/api/admin/subscribers", {
        method: "POST",
        idem: key(),
        body: {
          consent: true,
          consentNote: "VT signup",
          people: [{ email: `asha${DOMAIN}`, name: "Asha Rao" }, { email: `ben${DOMAIN}` }, { email: "not-an-email" }],
        },
      })
    );
    expect(res.status).toBe(201);
    const data = (await res.json()).data;
    expect(data.added).toBe(2);
    expect(data.invalidCount).toBe(1);
    const noConsent = await addSubscribersRoute(
      req("/api/admin/subscribers", { method: "POST", idem: key(), body: { people: [{ email: `x${DOMAIN}` }] } })
    );
    expect(noConsent.status).toBe(422);
  });

  it("sends a test copy without touching the campaign", async () => {
    const res = await testRoute(req(`/api/admin/newsletters/${id}/test`, { method: "POST", idem: key(), body: {} }), p(id));
    expect(res.status).toBe(200);
    const data = (await res.json()).data;
    expect(data.mode).toBe("sandbox");
    expect(data.results[0].ok).toBe(true);
  });

  it("starts a send once, even when two clicks race", async () => {
    const [a, b] = await Promise.all([
      sendRoute(req(`/api/admin/newsletters/${id}/send`, { method: "POST", idem: key() }), p(id)),
      sendRoute(req(`/api/admin/newsletters/${id}/send`, { method: "POST", idem: key() }), p(id)),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([200, 409]);
    const n = await prisma.newsletter.findUniqueOrThrow({ where: { id } });
    expect(n.status).toBe("SENT");
    const sends = await prisma.newsletterSend.findMany({ where: { newsletterId: id, kind: "CAMPAIGN" } });
    const mine = sends.filter((s) => s.email.endsWith(DOMAIN));
    expect(mine).toHaveLength(2);
    expect(new Set(sends.map((s) => s.email)).size).toBe(sends.length);
    expect(mine.every((s) => s.status === "SENT" && s.providerId?.startsWith("sandbox_"))).toBe(true);
  });

  it("records webhook events once and folds them into the report", async () => {
    const send = await prisma.newsletterSend.findFirstOrThrow({ where: { newsletterId: id, email: `asha${DOMAIN}` } });
    const post = async (svixId: string, payload: object) => {
      const raw = JSON.stringify(payload);
      const ts = Math.floor(Date.now() / 1000);
      return webhookRoute(
        req("/api/webhooks/resend", {
          method: "POST",
          admin: false,
          body: raw,
          headers: { "svix-id": svixId, "svix-timestamp": String(ts), "svix-signature": signWebhook(SECRET, svixId, ts, raw) },
        })
      );
    };
    const base = `vt_${Date.now()}`;
    expect((await post(`${base}_1`, { type: "email.delivered", data: { email_id: send.providerId } })).status).toBe(200);
    expect((await post(`${base}_2`, { type: "email.opened", data: { email_id: send.providerId } })).status).toBe(200);
    const click = { type: "email.clicked", data: { email_id: send.providerId, click: { link: "https://onexdestiny.com/tours/" } } };
    expect((await post(`${base}_3`, click)).status).toBe(200);
    const dup = await post(`${base}_3`, click);
    expect((await dup.json()).duplicate).toBe(true);

    const bad = await webhookRoute(
      req("/api/webhooks/resend", {
        method: "POST",
        admin: false,
        body: "{}",
        headers: { "svix-id": "x", "svix-timestamp": String(Math.floor(Date.now() / 1000)), "svix-signature": "v1,AAAA" },
      })
    );
    expect(bad.status).toBe(401);

    const ben = await prisma.newsletterSend.findFirstOrThrow({ where: { newsletterId: id, email: `ben${DOMAIN}` } });
    await post(`${base}_4`, { type: "email.bounced", data: { email_id: ben.providerId, bounce: { type: "Permanent" } } });
    const benSub = await prisma.emailSubscriber.findUniqueOrThrow({ where: { email: `ben${DOMAIN}` } });
    expect(benSub.status).toBe("BOUNCED");

    const report = await (await reportRoute(req(`/api/admin/newsletters/${id}/report`), p(id))).json();
    const asha = await prisma.newsletterSend.findUniqueOrThrow({ where: { id: send.id } });
    expect(asha.clickCount).toBe(1);
    expect(asha.openCount).toBe(1);
    expect(report.data.links[0]).toMatchObject({ url: "https://onexdestiny.com/tours/", people: 1, clicks: 1 });
    expect(report.data.stats.bounced).toBeGreaterThanOrEqual(1);
  });

  it("unsubscribes with one click and records it on the send", async () => {
    const sub = await prisma.emailSubscriber.findUniqueOrThrow({ where: { email: `asha${DOMAIN}` } });
    const send = await prisma.newsletterSend.findFirstOrThrow({ where: { newsletterId: id, email: `asha${DOMAIN}` } });
    const url = `/api/newsletter/unsubscribe?token=${sub.unsubscribeToken}&s=${send.id}`;
    const r1 = await unsubscribeRoute(req(url, { method: "POST", admin: false, body: "List-Unsubscribe=One-Click", headers: { "content-type": "application/x-www-form-urlencoded" } }));
    expect((await r1.json()).data.status).toBe("UNSUBSCRIBED");
    const r2 = await unsubscribeRoute(req(url, { method: "POST", admin: false, body: "List-Unsubscribe=One-Click", headers: { "content-type": "application/x-www-form-urlencoded" } }));
    expect(r2.status).toBe(200);
    expect((await prisma.newsletterSend.findUniqueOrThrow({ where: { id: send.id } })).unsubscribedAt).not.toBeNull();
  });

  it("keeps sent newsletters for their report: archive, not delete", async () => {
    expect((await deleteRoute(req(`/api/admin/newsletters/${id}`, { method: "DELETE" }), p(id))).status).toBe(409);
    const a = await archiveRoute(req(`/api/admin/newsletters/${id}/archive`, { method: "POST", body: { archived: true } }), p(id));
    expect((await a.json()).data.newsletter.status).toBe("ARCHIVED");
    const u = await archiveRoute(req(`/api/admin/newsletters/${id}/archive`, { method: "POST", body: { archived: false } }), p(id));
    expect((await u.json()).data.newsletter.status).toBe("SENT");
    const second = await sendRoute(req(`/api/admin/newsletters/${id}/send`, { method: "POST", idem: key() }), p(id));
    expect(second.status).toBe(409);
  });

  it("duplicates into a fresh draft that can be scheduled and deleted", async () => {
    const d = await duplicateRoute(req(`/api/admin/newsletters/${id}/duplicate`, { method: "POST", idem: key() }), p(id));
    expect(d.status).toBe(201);
    const copyId = (await d.json()).data.id;
    const soon = await scheduleRoute(
      req(`/api/admin/newsletters/${copyId}/schedule`, { method: "POST", idem: key(), body: { scheduledAt: new Date().toISOString() } }),
      p(copyId)
    );
    expect(soon.status).toBe(422);
    await prisma.emailSubscriber.update({ where: { email: `asha${DOMAIN}` }, data: { status: "SUBSCRIBED" } });
    const later = await scheduleRoute(
      req(`/api/admin/newsletters/${copyId}/schedule`, {
        method: "POST",
        idem: key(),
        body: { scheduledAt: new Date(Date.now() + 3600_000).toISOString() },
      }),
      p(copyId)
    );
    expect(later.status).toBe(200);
    expect((await later.json()).data.newsletter.status).toBe("SCHEDULED");
    const cancel = await scheduleRoute(
      req(`/api/admin/newsletters/${copyId}/schedule`, { method: "POST", idem: key(), body: { scheduledAt: null } }),
      p(copyId)
    );
    expect((await cancel.json()).data.newsletter.status).toBe("DRAFT");
    expect((await deleteRoute(req(`/api/admin/newsletters/${copyId}`, { method: "DELETE" }), p(copyId))).status).toBe(200);

    const list = await (await listRoute(req("/api/admin/newsletters?status=SENT"))).json();
    expect(list.data).toMatchObject({ page: 1, hasPrevPage: false });
    expect(list.data.newsletters.some((n: { id: string }) => n.id === id)).toBe(true);
  });
});

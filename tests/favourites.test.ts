import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getPrisma } from "@/lib/prisma";
import { GET as getFavourites, POST as postFavourite } from "@/app/api/user/favourites/route";
import { PATCH as patchFavourite, DELETE as deleteFavourite } from "@/app/api/user/favourites/[slug]/route";
import { allTrips } from "@/data/queries";
import { createMockRequest } from "./helpers";

describe("Customer Favourites CRUD (/api/user/favourites)", () => {
  const catalogSlugs = allTrips().map((t) => t.slug);
  const slugA = catalogSlugs[0];
  const slugB = catalogSlugs[1] ?? catalogSlugs[0];

  let testUserId = "";
  let tokenPayload: { sub: string; role: string };

  beforeAll(async () => {
    const prisma = getPrisma();
    if (!prisma) throw new Error("Database not configured for tests");

    const user = await prisma.user.create({
      data: {
        email: `fav_test_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`,
        name: "Favourites Test Member",
        role: "MEMBER",
      },
    });
    testUserId = user.id;
    tokenPayload = { sub: user.id, role: "MEMBER" };
  });

  afterAll(async () => {
    const prisma = getPrisma();
    if (prisma && testUserId) {
      await prisma.user.deleteMany({ where: { id: testUserId } });
    }
  });

  it("rejects unauthenticated requests with 401 across all favourites endpoints", async () => {
    const slugCtx = { params: Promise.resolve({ slug: slugA }) };

    expect((await getFavourites(createMockRequest("/api/user/favourites"))).status).toBe(401);
    expect(
      (
        await postFavourite(
          createMockRequest("/api/user/favourites", {
            method: "POST",
            body: { tripSlug: slugA },
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await patchFavourite(
          createMockRequest(`/api/user/favourites/${slugA}`, {
            method: "PATCH",
            body: { note: "test" },
          }),
          slugCtx
        )
      ).status
    ).toBe(401);
    expect(
      (
        await deleteFavourite(
          createMockRequest(`/api/user/favourites/${slugA}`, { method: "DELETE" }),
          slugCtx
        )
      ).status
    ).toBe(401);
  });

  it("rejects invalid trip slugs with 400", async () => {
    const res = await postFavourite(
      createMockRequest("/api/user/favourites", {
        method: "POST",
        token: tokenPayload,
        body: { tripSlug: "not-a-real-trip-slug" },
      })
    );
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
  });

  it("supports create, list, note update, guest batch sync, and deletion", async () => {
    // 1. Empty initial list
    const initialRes = await getFavourites(
      createMockRequest("/api/user/favourites", { token: tokenPayload })
    );
    const initialJson = await initialRes.json();
    expect(initialRes.status).toBe(200);
    expect(initialJson.data.total).toBe(0);

    // 2. Create saved trip with initial note
    const createRes = await postFavourite(
      createMockRequest("/api/user/favourites", {
        method: "POST",
        token: tokenPayload,
        body: { tripSlug: slugA, note: "October leave dates" },
      })
    );
    const createJson = await createRes.json();
    expect(createRes.status).toBe(201);
    expect(createJson.data.favourite.tripSlug).toBe(slugA);
    expect(createJson.data.favourite.note).toBe("October leave dates");

    // 3. Patch note on saved trip
    const patchRes = await patchFavourite(
      createMockRequest(`/api/user/favourites/${slugA}`, {
        method: "PATCH",
        token: tokenPayload,
        body: { note: "Moving to November departure" },
      }),
      { params: Promise.resolve({ slug: slugA }) }
    );
    const patchJson = await patchRes.json();
    expect(patchRes.status).toBe(200);
    expect(patchJson.data.favourite.note).toBe("Moving to November departure");

    // 4. Batch sync guest items (filters out unknown slug automatically)
    const syncRes = await postFavourite(
      createMockRequest("/api/user/favourites", {
        method: "POST",
        token: tokenPayload,
        body: {
          items: [
            { tripSlug: slugB, note: "Compare with Ladakh" },
            { tripSlug: "invalid-slug-ignored", note: "Should drop" },
          ],
        },
      })
    );
    const syncJson = await syncRes.json();
    expect(syncRes.status).toBe(200);
    const syncedSlugs = syncJson.data.favourites.map((f: { tripSlug: string }) => f.tripSlug);
    expect(syncedSlugs).toContain(slugA);
    expect(syncedSlugs).toContain(slugB);
    expect(syncedSlugs).not.toContain("invalid-slug-ignored");

    // 5. Delete saved trip
    const delRes = await deleteFavourite(
      createMockRequest(`/api/user/favourites/${slugA}`, {
        method: "DELETE",
        token: tokenPayload,
      }),
      { params: Promise.resolve({ slug: slugA }) }
    );
    const delJson = await delRes.json();
    expect(delRes.status).toBe(200);
    expect(delJson.data.deletedSlug).toBe(slugA);

    // 6. Second delete on already removed slug returns 404
    const delMissingRes = await deleteFavourite(
      createMockRequest(`/api/user/favourites/${slugA}`, {
        method: "DELETE",
        token: tokenPayload,
      }),
      { params: Promise.resolve({ slug: slugA }) }
    );
    expect(delMissingRes.status).toBe(404);
  });
});

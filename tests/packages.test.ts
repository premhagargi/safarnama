import { describe, it, expect } from "vitest";
import { GET as getPackagesRoute } from "@/app/api/packages/route";
import { GET as getPackageSlugRoute } from "@/app/api/packages/[slug]/route";
import { createMockRequest } from "./helpers";

describe("Packages & Seat Availability Engine", () => {
  it("returns all active packages with live seat indicators", async () => {
    const res = await getPackagesRoute();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.data)).toBe(true);
    expect(json.data.length).toBeGreaterThanOrEqual(7);

    // Verify properties on each package
    for (const pkg of json.data) {
      expect(pkg).toHaveProperty("slug");
      expect(pkg).toHaveProperty("seatsTotal");
      expect(pkg).toHaveProperty("seatsAvailable");
      expect(pkg).toHaveProperty("seatsLeft");
      expect(pkg).toHaveProperty("soldOut");
      expect(pkg).toHaveProperty("almostGone");
      expect(typeof pkg.priceFrom).toBe("number");
      // A tour departure's cities share one group, so a city shows at most its own seats.
      expect(pkg.seatsLeft).toBeLessThanOrEqual(pkg.seatsAvailable);
    }
  });

  it("fetches single package detail by slug", async () => {
    const req = createMockRequest("/api/packages/spiti-high-desert-circuit--spi-2027-06-12--delhi");
    const res = await getPackageSlugRoute(req, {
      params: Promise.resolve({ slug: "spiti-high-desert-circuit--spi-2027-06-12--delhi" }),
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.slug).toBe("spiti-high-desert-circuit--spi-2027-06-12--delhi");
    expect(json.data.name).toContain("Spiti: The High Desert");
    expect(json.data.seatsLeft).toBeLessThanOrEqual(json.data.seatsAvailable);
  });

  it("returns 404 for unknown package slugs", async () => {
    const req = createMockRequest("/api/packages/non-existent-destination");
    const res = await getPackageSlugRoute(req, {
      params: Promise.resolve({ slug: "non-existent-destination" }),
    });
    const json = await res.json();

    expect(res.status).toBe(404);
    expect(json.success).toBe(false);
  });
});

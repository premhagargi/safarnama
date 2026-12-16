import { describe, expect, it } from "vitest";
import { departureLabel, packageLabel } from "@/lib/departure-label";
import { allTrips } from "@/data/queries";

describe("departureLabel", () => {
  it("names a known departure with a readable date and city", () => {
    const t = allTrips().find((x) => x.transit !== null && x.departures.length > 0)!;
    const dep = t.departures[0];
    const o = dep.origins[0];
    const label = departureLabel(`${t.slug}--${dep.id}--${o.city}`)!;
    expect(label.startsWith(`${t.name} · `)).toBe(true);
    expect(label).toMatch(/· \d{1,2} [A-Z][a-z]{2} \d{4} · from [A-Z]/);
  });

  it("falls back to the stored name for an unknown slug", () => {
    expect(departureLabel("nope--x--delhi")).toBeNull();
    expect(packageLabel({ slug: "nope--x--delhi", name: "Stored" })).toBe("Stored");
    expect(packageLabel(null)).toBe("—");
  });
});

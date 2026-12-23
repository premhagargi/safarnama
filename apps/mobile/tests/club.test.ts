import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { headline, PERKS, standingFor } from "~/features/club/standing";
import { POLICY_VERSION } from "~/lib/site";

describe("the Club", () => {
  it("counts finished trips the way the Club page says", () => {
    expect([0, 1, 2, 3, 7].map(standingFor)).toEqual(["explorer", "member", "member", "patron", "patron"]);
    expect(headline(1).text).toContain("Two more");
    expect(headline(2).text).toContain("One more");
  });
  it("promises no money the checkout can’t take off", () => expect(JSON.stringify(PERKS)).not.toContain("₹"));
  it("records the same privacy policy as the site", () => expect(readFileSync("../../src/lib/policy.ts", "utf8")).toContain(`POLICY_VERSION = "${POLICY_VERSION}"`));
});

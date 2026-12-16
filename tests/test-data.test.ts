import { describe, expect, it } from "vitest";
import { isTestEmail } from "@/lib/test-data";

describe("isTestEmail", () => {
  it("flags addresses only a test run would use", () => {
    for (const e of ["g_1796990567667_x@test.com", "Debug@Example.com", "a@example.org", "b@site.test", "c@x.invalid", "d@host.localhost", "CUST1@TEST.LOCAL"]) {
      expect(isTestEmail(e)).toBe(true);
    }
  });
  it("leaves real addresses alone", () => {
    for (const e of ["premhagaragi@gmail.com", "someone@testing.com", "ops@example.co.in", "mytest.com@gmail.com", "", null, "no-at-sign"]) {
      expect(isTestEmail(e)).toBe(false);
    }
  });
});

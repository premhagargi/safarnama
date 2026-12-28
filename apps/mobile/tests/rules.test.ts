import { describe, expect, it } from "vitest";
import { contactProblem, enquirySubject, fingerprint, isEmail } from "~/features/ask/rules";
import { lookupProblem, refundOf, statusOf, tidyNumber } from "~/features/status/rules";
import { live, type Voucher } from "~/features/wallet/rules";
import { dayText } from "~/lib/dates";
import { whenText } from "~/lib/plan";

describe("enquiries", () => {
  const good = { name: "Asha Rao", phone: "98765 43210", email: "" };
  it("asks for the first thing missing, from the top", () => {
    expect(contactProblem({ name: "", phone: "", email: "" })?.field).toBe("name");
    expect(contactProblem({ ...good, phone: "123" })?.field).toBe("phone");
    expect(contactProblem(good)).toBeNull();
    expect(contactProblem(good, true)?.field).toBe("email");
    expect(contactProblem({ ...good, email: "asha@" })?.field).toBe("email");
  });
  it("keeps the message where the team can see it", () => {
    expect(enquirySubject("Kutch", " For  two\nin March ")).toBe("Kutch: For two in March");
    expect(enquirySubject("", "")).toBeUndefined();
  });
  it("gives the same words the same key, and other words another", () => {
    expect(fingerprint({ a: 1 })).toBe(fingerprint({ a: 1 }));
    expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }));
    expect(isEmail("a@b.co")).toBe(true);
  });
});

describe("looking up a booking", () => {
  it("tidies a number typed on a phone", () => {
    expect(tidyNumber(" oxd-bk-2026-104823 ")).toBe("OXD-BK-2026-104823");
  });
  it("says what to fix", () => {
    expect(lookupProblem("", "a@b.co")?.field).toBe("number");
    expect(lookupProblem("104823", "a@b.co")?.field).toBe("number");
    expect(lookupProblem("OXD-BK-2026-104823", "")?.field).toBe("who");
    expect(lookupProblem("OXD-BK-2026-104823", "98765")?.field).toBe("who");
    expect(lookupProblem("oxd-bk-2026-104823", "98765 43210")).toBeNull();
  });
  it("has words for every state, and for one it doesn't know", () => {
    expect(statusOf("CONFIRMED").text).toBe("Confirmed");
    expect(statusOf("SOMETHING").text).toBe("Being updated");
    expect(refundOf("FAILED")).toContain("resending");
  });
});

describe("wallet and dates", () => {
  const v = (code: string, expiresAt: string | null, isRedeemed = false): Voucher => ({ code, title: code, discountType: "FLAT", discountValue: 100, minOrderValue: null, expiresAt, isRedeemed });
  it("shows only vouchers that still work, the one that ends first on top", () => {
    expect(live([v("later", "2027-05-01"), v("used", null, true), v("gone", "2026-01-01"), v("open", null), v("soon", "2027-01-05")], "2026-12-28").map((x) => x.code)).toEqual(["soon", "later", "open"]);
  });
  it("writes dates and times the way the app says them", () => {
    expect(dayText("2027-01-03")).toBe("3 Jan 2027");
    expect(whenText("Day 02 · 16:30")).toBe("Day 2, 4:30 pm");
    expect(whenText("Day 9")).toBe("Day 9");
  });
});

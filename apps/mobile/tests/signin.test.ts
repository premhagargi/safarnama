import { describe, expect, it } from "vitest";
import { ApiError } from "~/lib/api";
import { betterEmail, codeIn, countdown, endings, isEmail, troubleWith, waitWords, withEnding } from "~/features/signin/words";

describe("the email", () => {
  it("catches slips in the endings people use", () => {
    for (const slip of ["gmial.com", "gmai.com", "gmail.co", "gmail.con", "gnail.com", "gamil.com", "gmailcom"]) expect(betterEmail(`prem@${slip}`)).toBe("prem@gmail.com");
    expect(betterEmail("prem@yaho.com")).toBe("prem@yahoo.com");
    expect(betterEmail("prem@outlok.com")).toBe("prem@outlook.com");
    expect(betterEmail("prem@redifmail.com")).toBe("prem@rediffmail.com");
  });
  it("leaves real addresses alone", () => {
    for (const ok of ["gmail.com", "yahoo.co.in", "ymail.com", "mail.com", "onexdestiny.com", "git.edu", "zoho.com", "tcs.com", "me.com"]) expect(betterEmail(`prem@${ok}`)).toBeNull();
    expect(betterEmail("prem@gm")).toBeNull();
    expect(betterEmail("prem")).toBeNull();
  });
  it("offers endings while there is one to add", () => {
    expect(endings("")).toEqual([]);
    expect(endings("prem")).toHaveLength(4);
    expect(endings("prem@g")).toEqual(["gmail.com"]);
    expect(endings("prem@gmail.com")).toEqual([]);
    expect(withEnding(" Prem@g", "gmail.com")).toBe("prem@gmail.com");
  });
  it("knows a whole address from half of one", () => {
    expect(isEmail(" Prem@Gmail.com ")).toBe(true);
    expect(isEmail("prem@gmail")).toBe(false);
    expect(isEmail("prem gmail.com")).toBe(false);
  });
});

describe("the code", () => {
  it("is found in whatever was copied", () => {
    expect(codeIn("482913")).toBe("482913");
    expect(codeIn("482 913")).toBe("482913");
    expect(codeIn("482913 is your verification code")).toBe("482913");
    expect(codeIn("Call +91 93801 52451")).toBeNull();
    expect(codeIn("https://example.com")).toBeNull();
  });
  it("counts down in minutes and seconds", () => {
    expect([countdown(30_000), countdown(9_200), countdown(-5)]).toEqual(["0:30", "0:10", "0:00"]);
  });
  it("tells the guest what to do about each kind of trouble", () => {
    const of = (status: number, code?: string, message = "x") => troubleWith(new ApiError(message, status, code));
    expect(of(401, "OTP_INVALID").next).toBe("retype");
    expect(of(401, "OTP_EXPIRED").next).toBe("renew");
    expect(of(403, "PASSWORD_REQUIRED").next).toBe("email");
    expect(of(0, "OFFLINE", "You’re offline.")).toEqual({ text: "You’re offline.", next: "again" });
    expect(waitWords(new ApiError("Too many code requests. Please wait 432s before requesting another code.", 429, "RATE_LIMITED"))).toBe("Too many tries. Wait 8 minutes, then try again.");
  });
});

import { describe, expect, it } from "vitest";
import { codeIn, countdown, inboxFor, inMinutes, isEmail } from "@/components/auth/email-help";

describe("signing in by email", () => {
  it("knows an unfinished address", () => {
    expect(isEmail("a@b.co")).toBe(true);
    for (const bad of ["", "a", "a@b", "a@b.", "a b@", "a@b.c"]) expect(isEmail(bad)).toBe(false);
  });

  it("finds the code in whatever was copied", () => {
    expect(codeIn("482913")).toBe("482913");
    expect(codeIn("482 913")).toBe("482913");
    expect(codeIn("Your code is 482-913. It works for 10 minutes.")).toBe("482913");
    expect(codeIn("+91 93801 52451")).toBeNull();
    expect(codeIn("hello")).toBeNull();
  });

  it("opens the right inbox, and none it doesn't know", () => {
    expect(inboxFor("a@gmail.com")?.name).toBe("Gmail");
    expect(inboxFor("a@hotmail.co.uk")?.name).toBe("Outlook");
    expect(inboxFor("a@yahoo.co.in")?.name).toBe("Yahoo Mail");
    expect(inboxFor("a@live-music.com")).toBeNull();
    expect(inboxFor("a@bloortech.com")).toBeNull();
  });

  it("says waits the way people do", () => {
    expect(countdown(24_000)).toBe("0:24");
    expect(inMinutes("Please wait 432s and request a new code.")).toBe("Too many tries. Wait 8 minutes, then try again.");
    expect(inMinutes("Something else")).toBe("Something else");
  });
});

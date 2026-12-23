/** What the site's saved-passport rules make of passports from other countries. */
import { describe, expect, it } from "vitest";
import { checkPassport } from "../../../src/lib/passports/rules";
import { allCodes, plainNationality, SPECIMEN } from "../src/core/countries";

const base = { surname: "SAMPLE", givenNames: "ASHA", number: "Z1234567", nationality: "Indian", sex: "F", dob: "1994-08-14", issuedOn: "2023-03-09", expiresOn: "2033-03-08", consent: true };
const ask = (over: object) => {
  const r = checkPassport({ ...base, ...over }, { today: "2026-12-23", keepNumber: false });
  return r.ok ? "ok" : r.field;
};

describe("the site's rules", () => {
  it("take every nationality a scan can give", () => {
    for (const code of allCodes().filter((c) => c !== SPECIMEN)) expect([code, ask({ nationality: plainNationality(code), number: "P12345678" })]).toEqual([code, code === "IND" ? "number" : "ok"]);
  });
  it("take a passport with one name", () => expect(ask({ surname: "", givenNames: "TAN MEI LING", nationality: "Singaporean", number: "K1234567E" })).toBe("ok"));

  // The gaps below are real today. When the site's own fix lands, these turn red: change "number" and "expiresOn" to "ok".
  it("refuse new Indian numbers with two letters, and any that end in 0", () => {
    expect(ask({ number: "AB123456" })).toBe("number");
    expect(ask({ number: "Z1234560" })).toBe("number");
  });
  it("refuse a UK passport that carried over months from the old one", () => {
    expect(ask({ nationality: "British", number: "533380006", issuedOn: "2018-06-01", expiresOn: "2029-03-01" })).toBe("expiresOn");
  });
});

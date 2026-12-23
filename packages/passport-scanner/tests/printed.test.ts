import { describe, expect, it } from "vitest";
import { Tally } from "../src/core/tally";
import { readLine1, readLine2 } from "../src/core/mrz";
import { writeLines } from "./support/write";
import { codeSpellings, confirmName, issueDate, numberPrinted, printedDates } from "../src/core/printed";
import { checkPassport, compareNames, sixMonthsAfter } from "../src/core/checks";
import { planZoom, COMFORT } from "../src/core/distance";
import type { PassportDetails, TextLine } from "../src/core/types";
import { compareNames as siteCompare } from "../../../src/lib/documents/names";
import { sixMonthsAfter as siteSix } from "../../../src/lib/documents/rules";

const page = (...t: string[]): TextLine[] => t.map((text) => ({ text, box: [0, 0, 1, 0, 1, 1, 0, 1] }));

describe("letters the code lines can't hold", () => {
  it("spells accented names the ways ICAO allows", () => {
    expect(codeSpellings("Müller")).toEqual(expect.arrayContaining(["MUELLER", "MULLER", "MUXXLLER"]));
    expect(codeSpellings("Straße")).toContain("STRASSE");
    expect(codeSpellings("Muñoz")).toEqual(expect.arrayContaining(["MUNOZ", "MUNXXOZ"]));
    expect(codeSpellings("Nguyễn")).toEqual(["NGUYEN"]);
    expect(codeSpellings("Ærøskøbing")).toContain("AEROESKOEBING");
    expect(codeSpellings("D'Souza")).toEqual(expect.arrayContaining(["DSOUZA", "D SOUZA"]));
    expect(codeSpellings("Smith-Jones")).toEqual(["SMITH JONES"]);
    expect(codeSpellings("ŁUKASZ İĞDIR")).toEqual(["LUKASZ IGDIR"]);
  });
  it("finds a code name on a page that prints it with accents", () => {
    expect(confirmName("MUELLER", page("MÜLLER"))).toEqual({ value: "MUELLER", seen: true });
    expect(confirmName("ASHAKMEERA", page("ASHA MEERA"))).toEqual({ value: "ASHA MEERA", seen: true });
    expect(confirmName("RAKESH", page("RAKESH"))).toEqual({ value: "RAKESH", seen: true });
    expect(confirmName("ASHA", page("SAMPLE"))).toEqual({ value: "ASHA", seen: false });
  });
  it("cross-checks the printed number", () => {
    expect(numberPrinted("AB123450", page("Passport No. AB123450"))).toBe("exact");
    expect(numberPrinted("AB123450", page("A B 1 2 3 4 5 0"))).toBe("exact");
    expect(numberPrinted("AB123450", page("AB12345O"))).toBe("close");
    expect(numberPrinted("123456789", page("123456789012"))).toBe("longer");
  });
});

describe("printed dates", () => {
  it("reads the styles passports use", () => {
    expect(printedDates(["09/03/2023"])).toEqual(["2023-03-09"]);
    expect(printedDates(["09 MAR/MARS 2023", "08.03.2033", "14 AUG 94"])).toEqual(["2023-03-09", "2033-03-08", "2094-08-14"].filter((d) => d < "2100"));
    expect(printedDates(["09 MAR 2023 08 MAR 2033"])).toEqual(["2023-03-09", "2033-03-08"]);
    expect(printedDates(["16 01 2020", "15012030", "533380006"])).toEqual(["2020-01-16", "2030-01-15"]);
    expect(printedDates(["31/02/2023", "ROOM 12 / 34"])).toEqual([]);
  });
  it("picks the issue date, not birth or expiry", () => {
    const d = ["1994-08-14", "2023-03-09", "2033-03-08"];
    expect(issueDate(d, "1994-08-14", "2033-03-08", "2026-12-23")).toBe("2023-03-09");
    expect(issueDate(["1994-08-14", "2033-03-08"], "1994-08-14", "2033-03-08", "2026-12-23")).toBe("");
  });
  it("allows the UK's ten years and nine months", () => {
    expect(issueDate(["2018-06-01"], "1980-01-01", "2029-03-01", "2026-12-23")).toBe("2018-06-01");
  });
});

const D: PassportDetails = { surname: "SAMPLE", givenNames: "ASHA MEERA", number: "Z1234560", nationality: "IND", issuer: "IND", dob: "1994-08-14", sex: "F", expiresOn: "2027-05-01", issuedOn: "2017-05-02" };
describe("checks", () => {
  it("finds an expired passport, and one that runs out too soon", () => {
    expect(checkPassport(D, { today: "2027-06-01" })).toEqual([{ kind: "expired", on: "2027-05-01" }]);
    expect(checkPassport(D, { today: "2026-12-23", tripEnds: "2026-12-30" })).toEqual([{ kind: "expires-soon", on: "2027-05-01", needed: "2027-06-30" }]);
    expect(checkPassport(D, { today: "2026-12-23", tripEnds: "2026-10-30" })).toEqual([]);
  });
  it("compares names", () => {
    expect(checkPassport(D, { today: "2026-12-23", bookedName: "Asha Sample" })).toEqual([{ kind: "name", match: "PARTIAL", booked: "Asha Sample" }]);
    expect(compareNames("Jörg Müller", "JOERG MUELLER")).toBe("SAME");
    expect(checkPassport({ ...D, nationality: "NPL" }, { today: "2026-12-23" })).toEqual([{ kind: "other-nationality", code: "NPL" }]);
  });
  it("agrees with the site's own rules", () => {
    for (const [a, b] of [["Asha Sample", "ASHA SAMPLE"], ["Sample Asha", "ASHA SAMPLE"], ["A Sample", "ASHA MEERA SAMPLE"], ["Ravi K", "ASHA SAMPLE"], ["Mrs. Asha Sample", "ASHA SAMPLE"], ["", "ASHA"]] as const) expect(compareNames(a, b)).toBe(siteCompare(a, b));
    for (const d of ["2026-08-31", "2027-02-28", "2026-12-23"]) expect(sixMonthsAfter(d)).toBe(siteSix(d));
  });
});

describe("how far to hold the phone", () => {
  it("stays within arm's comfort and the lens's reach on common phones", () => {
    for (const lens of [{ fieldOfView: 53, nearest: 100, maxZoom: 8 }, { fieldOfView: 53, nearest: 200, maxZoom: 15 }, { fieldOfView: 53, nearest: 240, maxZoom: 10 }, { fieldOfView: 60, nearest: 0, maxZoom: 4 }]) {
      const p = planZoom(lens);
      expect(p.distance).toBeGreaterThanOrEqual(COMFORT.from);
      expect(p.distance).toBeLessThanOrEqual(COMFORT.to);
      expect(p.distance).toBeGreaterThan(lens.nearest);
      expect(p.zoom).toBeLessThan(2.6);
    }
  });
  it("without zoom the phone would have to be uncomfortably close", () => expect(planZoom({ fieldOfView: 53, nearest: 0, maxZoom: 1 }).distance).toBeLessThan(160));
});

describe("names whose filler was misread", () => {
  const draftOf = (first: string, ...printed: string[]) => {
    const t = new Tally();
    const [, second] = writeLines({ issuer: "IND", surname: "SAMPLE", given: "ASHA", number: "Z1234560", dob: "940814", expiry: "330308" });
    for (let i = 0; i < 3; i++) t.add(readLine1(first), readLine2(second), page(...printed, "Z1234560", "09/03/2023"));
    return t.draft("2026-12-23");
  };
  it("puts two names back together from the printed page, and asks", () => {
    for (const line of ["P<INDSAMPLE<ASHA<MEERA<<<<<<<<<<<<<<<<<<<<<<", "P<INDSAMPLEASHA<MEERA<<<<<<<<<<<<<<<<<<<<<<<"]) {
      const d = draftOf(line, "SAMPLE", "ASHA MEERA");
      expect([d.details.surname, d.details.givenNames]).toEqual(["SAMPLE", "ASHA MEERA"]);
      expect(d.confirm).toEqual(["surname", "givenNames", "issuedOn"]);
    }
  });
  it("leaves a real single name alone", () => {
    const d = draftOf("P<SGPTAN<MEI<LING<<<<<<<<<<<<<<<<<<<<<<<<<<<", "TAN MEI LING");
    expect([d.details.surname, d.details.givenNames, d.notes, d.confirm]).toEqual(["", "TAN MEI LING", ["single-name"], ["issuedOn"]]);
  });
  it("takes a worn expiry from the print, and asks", () => {
    const t = new Tally();
    for (let i = 0; i < 3; i++) t.add(readLine1("P<INDSAMPLE<<ASHA<<<<<<<<<<<<<<<<<<<<<<<<<<<"), readLine2("Z1234560<0IND9408148F"), page("SAMPLE", "ASHA", "Z1234560", "14/08/1994", "09/03/2023", "08/03/2033"));
    const d = t.draft("2026-12-23");
    expect([d.details.number, d.details.dob, d.details.expiresOn, d.details.issuedOn]).toEqual(["Z1234560", "1994-08-14", "2033-03-08", "2023-03-09"]);
    expect([d.missing, d.confirm]).toEqual([[], ["expiresOn", "issuedOn"]]);
  });
  it("asks when the print doesn't back the name up", () => {
    expect(draftOf("P<INDSANPLE<<ASHA<<<<<<<<<<<<<<<<<<<<<<<<<<<", "SAMPLE", "ASHA").confirm).toContain("surname");
  });
});

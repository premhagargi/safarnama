import { describe, expect, it } from "vitest";
import { birthDate, checkDigit, cleanLine, expiryDate, otherDocument, readLine1, readLine2 } from "../src/core/mrz";
import { isCountryCode, nationalityLabel } from "../src/core/countries";
import { numberPrinted } from "../src/core/printed";
import type { TextLine } from "../src/core/types";
import { writeLines, type Made } from "./support/write";

describe("published specimen lines", () => {
  it("reads the ICAO specimen", () => {
    expect(readLine1("P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<")).toMatchObject({ type: "P", issuer: "UTO", surname: "ERIKSSON", givenNames: "ANNA MARIA", cut: false });
    const l = readLine2("L898902C36UTO7408122F1204159ZE184226B<<<<<10");
    expect(l).toMatchObject({ number: "L898902C3", nationality: "UTO", dob: "740812", sex: "F", expiry: "120415", ok: { number: true, dob: true, expiry: true, optional: true, all: true } });
  });
  it("reads Germany's one-letter code and an unstated sex", () => {
    expect(readLine1("P<D<<MUSTERMANN<<ERIKA<<<<<<<<<<<<<<<<<<<<<<")).toMatchObject({ issuer: "D", surname: "MUSTERMANN", givenNames: "ERIKA" });
    expect(readLine2("C01X0006H1D<<6408125F1710319<<<<<<<<<<<<<<<0")).toMatchObject({ number: "C01X0006H", nationality: "D", ok: { all: true } });
  });
  it("reads China's two passport types, with letters in the optional part", () => {
    expect(readLine1("POCHNABULIKEMU<<ABULA<<<<<<<<<<<<<<<<<<<<<<<")).toMatchObject({ type: "PO", issuer: "CHN", surname: "ABULIKEMU", givenNames: "ABULA" });
    expect(readLine2("E596593216CHN9701078M2510077LAKCLCLMMBKGG932")).toMatchObject({ number: "E59659321", nationality: "CHN", ok: { all: true } });
    expect(readLine1("PTCHNCESHI<<YANGBEN<<<<<<<<<<<<<<<<<<<<<<<<<")).toMatchObject({ type: "PT", issuer: "CHN", surname: "CESHI" });
    expect(readLine2("G622925996CHN8310291F1904220LCOCMKNENBPJB984")).toMatchObject({ number: "G62292599", ok: { all: true } });
  });
  it("puts back a filler the reader skipped, only where both check digits agree", () => {
    expect(readLine2("A123456784MYS9602142F2902131960214015678<<12")).toMatchObject({ optional: "960214015678<<", ok: { all: true } });
    expect(readLine2("A123456784MYS9602142F2902131960214015678<12")).toMatchObject({ optional: "960214015678<<", ok: { all: true } });
    expect(readLine2("A123456784MYS9602142F2902131960214015679<12")?.ok.all).toBe(false);
  });
  it("knows a visa and an ID card even when an O came back as a zero", () => {
    expect(otherDocument(["V<UT0ERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<"])).toBe(true);
    expect(otherDocument(["7408122F1204159UT0<<<<<<<<<<<6"])).toBe(true);
    expect(otherDocument(["P<UT0ERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<"])).toBe(false);
  });
  it("reads an Indian passport with no surname", () => {
    expect(readLine1("P<IND<<FIRST<NAME<<<<<<<<<<<<<<<<<<<<<<<<<<<")).toMatchObject({ issuer: "IND", surname: "", givenNames: "FIRST NAME" });
  });
});

/** Shapes of passport from around the world. Numbers follow each country's pattern; people are invented. */
const WORLD: (Made & { note: string })[] = [
  { note: "India, usual number", issuer: "IND", surname: "SAMPLE", given: "ASHA MEERA", number: "Z1234560", dob: "940814", expiry: "330308" },
  { note: "India, two letters", issuer: "IND", surname: "SAMPLE", given: "RAVI", number: "AB123450", dob: "880229", sex: "M", expiry: "351130" },
  { note: "Germany", issuer: "D", surname: "MUELLER SCHMIDT", given: "JOERG", number: "C01X00T47", dob: "750101", sex: "M", expiry: "290630" },
  { note: "France, letters inside", issuer: "FRA", surname: "DE LA TOUR", given: "HELENE", number: "14AV12345", dob: "690911", expiry: "300115" },
  { note: "Spain, ID in the optional part", issuer: "ESP", surname: "ESPANOLA ESPANOLA", given: "CARMEN", number: "ZAB000254", dob: "800101", expiry: "300601", optional: "A9999999900" },
  { note: "Netherlands", issuer: "NLD", surname: "DE BRUIJN", given: "WILLEKE LISELOTTE", number: "SPECI2014", dob: "650310", expiry: "340309", optional: "999999990" },
  { note: "UK, digits only", issuer: "GBR", surname: "UK SPECIMEN", given: "ANGELA ZOE", number: "533380006", dob: "881204", expiry: "300927" },
  { note: "UK overseas citizen", issuer: "GBR", nationality: "GBO", surname: "SAMPLE", given: "JO", number: "533380015", dob: "700101", expiry: "310101" },
  { note: "USA", issuer: "USA", surname: "TRAVELER", given: "HAPPY", number: "E00007730", dob: "500101", expiry: "300115", optional: "910238682" },
  { note: "UAE", issuer: "ARE", surname: "AL SAMPLE", given: "MARYAM", number: "P12345678", dob: "910503", expiry: "310502" },
  { note: "Singapore, ends in a letter", issuer: "SGP", surname: "", given: "TAN MEI LING", number: "K1234567E", dob: "850612", expiry: "320611", optional: "S8512345A" },
  { note: "Thailand", issuer: "THA", surname: "SOMSAK", given: "ANONG", number: "AA1234567", dob: "930722", expiry: "340721", optional: "1234567890123" },
  { note: "Malaysia, one name", issuer: "MYS", surname: "", given: "NUR AISYAH BINTI AHMAD", number: "A12345678", dob: "960214", expiry: "290213", optional: "960214015678" },
  { note: "Vietnam", issuer: "VNM", surname: "NGUYEN", given: "THI MINH", number: "C1234567", dob: "870930", expiry: "330929", optional: "012345678901" },
  { note: "Nepal", issuer: "NPL", surname: "SHRESTHA", given: "BINA", number: "12345678", dob: "900101", expiry: "310101" },
  { note: "Bhutan, one name", issuer: "BTN", surname: "", given: "TASHI", number: "G123456", dob: "820301", sex: "M", expiry: "290228" },
  { note: "Sri Lanka", issuer: "LKA", surname: "WICKRAMASINGHE ARACHCHIGE", given: "DILANI", number: "N1234567", dob: "791130", expiry: "281129" },
  { note: "Japan", issuer: "JPN", surname: "GAIMU", given: "SAKURA", number: "XS1234567", dob: "790220", expiry: "301111" },
  { note: "Korea", issuer: "KOR", surname: "LEE", given: "SUYEON", number: "M70689098", dob: "870914", expiry: "311221", optional: "2154710" },
  { note: "Iceland, long optional", issuer: "ISL", surname: "ANNA", given: "TEST", number: "A3536444", dob: "751212", expiry: "290101", optional: "1212755239" },
  { note: "Kosovo", issuer: "RKS", surname: "SAMPLE", given: "ARTA", number: "P00000001", dob: "880808", expiry: "310807" },
  { note: "Refugee travel document code", issuer: "D", nationality: "XXB", surname: "SAMPLE", given: "NOOR", number: "J01234567", dob: "000101", expiry: "290101" },
  { note: "Stateless", issuer: "SWE", nationality: "XXA", surname: "SAMPLE", given: "SAM", number: "12345678", dob: "010203", sex: "<", expiry: "290101" },
  { note: "United Nations", type: "PP", issuer: "UNO", surname: "SAMPLE", given: "KIM", number: "123456789", dob: "660606", expiry: "270606" },
  { note: "Unknown day and month of birth", issuer: "AFG", surname: "SAMPLE", given: "GUL", number: "P01234567", dob: "71<<<<", expiry: "290909" },
  { note: "Optional digit left as filler", issuer: "ITA", surname: "ROSSI", given: "BIANCA", number: "YA1234567", dob: "810405", expiry: "310404", emptyDigit: "<" },
];

describe("passports from many countries", () => {
  for (const p of WORLD)
    it(p.note, () => {
      const [a, b] = writeLines(p);
      expect(a).toHaveLength(44);
      expect(b).toHaveLength(44);
      expect(readLine1(a)).toMatchObject({ issuer: p.issuer, surname: p.surname, givenNames: p.given });
      const l = readLine2(b);
      expect(l).toMatchObject({ number: p.number, nationality: p.nationality ?? p.issuer, dob: p.dob, sex: p.sex === "M" ? "M" : p.sex === "<" ? "X" : "F", expiry: p.expiry });
      expect(l?.ok.all).toBe(true);
    });

  it("knows every ICAO code used above, and shows a real country name", () => {
    for (const p of WORLD) expect(isCountryCode(p.issuer)).toBe(true);
    expect(nationalityLabel("IND")).toBe("Indian");
    expect(nationalityLabel("NIU")).toBe("Niue");
    expect(nationalityLabel("NIC")).toBe("Nicaragua");
    expect(nationalityLabel("WLF")).not.toBe("WLF");
  });
});

describe("text as a phone camera reads it", () => {
  const [, b] = writeLines({ issuer: "IND", surname: "SAMPLE", given: "ASHA", number: "Z1234560", dob: "940814", expiry: "330308" });
  it("mends letters and digits that look alike", () => {
    expect(readLine2(b.replace("Z1234560", "2I23456O"))).toMatchObject({ number: "Z1234560", ok: { all: true } });
    expect(readLine2(b.replace("940814", "94O8I4"))).toMatchObject({ dob: "940814", ok: { all: true } });
    expect(readLine2(b.replace("IND", "1ND"))).toMatchObject({ nationality: "IND", ok: { all: true } });
  });
  it("reads other marks as fillers, and ignores spaces", () => {
    expect(cleanLine("P‹IND«‹ASHA ‹ <")).toBe("P<IND<<<ASHA<<");
    expect(readLine2(b.replace(/<<</g, " «< "))).toMatchObject({ ok: { all: true } });
  });
  it("rebuilds a run of fillers that came back short, long or as letters", () => {
    expect(readLine2(b.replace("<<<<<<<<<<<<<<", "<<<<<<<<<<"))?.ok.all).toBe(true);
    expect(readLine2(b.replace("<<<<<<<<<<<<<<", "<<<<<<<<<<<<<<<<"))?.ok.all).toBe(true);
    expect(readLine2(b.replace("<<<<<<<<<<<<<<", "<<<<<K<<<<C<<<"))?.ok.all).toBe(true);
  });
  it("never lets a wrong letter or digit through unseen", () => {
    const printed = [{ text: "Z1234560", box: [0, 0, 1, 0, 1, 1, 0, 1] as TextLine["box"] }];
    let blind = 0;
    for (let i = 0; i < 44; i++)
      for (const c of "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ<") {
        if (c === b.charAt(i)) continue;
        const l = readLine2(b.slice(0, i) + c + b.slice(i + 1));
        if (!l?.ok.all) continue;
        expect([l.dob, l.expiry]).toEqual(["940814", "330308"]);
        if (l.number === "Z1234560") continue;
        // Only letters worth the same as the right one get this far, and the printed number gives them away.
        blind++;
        expect(numberPrinted(l.number, printed) === "exact" || (!l.numberDoubt && numberPrinted(l.number, printed) === "close")).toBe(false);
      }
    expect(blind).toBeLessThan(12);
  });
  it("flags numbers whose letters a check digit can't tell from a digit", () => {
    const [, k] = writeLines({ issuer: "SGP", surname: "", given: "TAN", number: "K1234567E", dob: "850612", expiry: "320611" });
    expect(readLine2(k)?.numberDoubt).toBe(true);
    expect(readLine2(b)?.numberDoubt).toBe(false);
  });
  it("doesn't take other text for a code line", () => {
    for (const t of ["", "REPUBLIC OF INDIA", "1234567890123456789012345678901234567890", "SAMPLE CITY 09 MAR 2023", "<".repeat(44)]) expect(readLine2(t)?.ok.all ?? false).toBe(false);
  });
});

describe("names", () => {
  it("notices a name that ran out of room", () => {
    const [a] = writeLines({ issuer: "IND", surname: "VENKATANARASIMHARAJUVARIPETA", given: "SATYANARAYANA GOPALAKRISHNAN", number: "Z1234567", dob: "940814", expiry: "330308" });
    expect(readLine1(a)?.cut).toBe(true);
  });
  it("drops noise after the names", () => {
    expect(readLine1("P<INDSAMPLE<<ASHA<MEERA<<<<<<<<K<<<<<<<<<<<<")).toMatchObject({ givenNames: "ASHA MEERA" });
  });
  it("reads digits inside a name as the letters they must be", () => {
    expect(readLine1("P<UT0ERIK55ON<<ANNA<MAR1A<<<<<<<<<<<<<<<<<<<")).toMatchObject({ issuer: "UTO", surname: "ERIKSSON", givenNames: "ANNA MARIA" });
  });
});

describe("other documents and dates", () => {
  it("knows an ID card and a visa from a passport", () => {
    expect(otherDocument(["I<UTOD231458907<<<<<<<<<<<<<<<", "7408122F1204159UTO<<<<<<<<<<<6"])).toBe(true);
    expect(otherDocument(["V<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<"])).toBe(true);
    expect(otherDocument(["P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<"])).toBe(false);
  });
  it("puts birth years in the right century", () => {
    expect(birthDate("240101", "2026-12-23")).toBe("2024-01-01");
    expect(birthDate("270101", "2026-12-23")).toBe("1927-01-01");
    expect(birthDate("71<<<<", "2026-12-23")).toBe("");
    expect(expiryDate("330308")).toBe("2033-03-08");
  });
  it("matches ICAO's worked check digit", () => expect(checkDigit("520727")).toBe(3));
});

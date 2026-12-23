import { describe, expect, it } from "vitest";
import { fromIso, indiaToday, toIso, typeDate } from "~/lib/dates";

describe("typed dates", () => {
  it("adds the slashes while typing, and lets go of them when deleting", () => {
    let v = "";
    for (const c of "24121995") v = typeDate(v + c, v);
    expect(v).toBe("24/12/1995");
    expect(typeDate("24/1", "24/12/")).toBe("24/1");
    expect(typeDate("24", "24/")).toBe("24");
    expect(typeDate("24-12-1995", "")).toBe("24/12/1995");
  });
  it("only takes real days", () => {
    expect(toIso("29/02/2028")).toBe("2028-02-29");
    for (const no of ["31/02/2027", "29/02/2027", "1/1/2020", "", "24/13/2020"]) expect(toIso(no)).toBe("");
    expect(fromIso("2031-12-24")).toBe("24/12/2031");
  });
  it("counts the day in India", () => expect(indiaToday(Date.parse("2026-12-23T19:00:00Z"))).toBe("2026-12-24"));
});

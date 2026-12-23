/** Remembers what each frame read, and says when enough of them agree. Kept in memory only. */
import type { Field, PassportDetails, ScanDraft, TextLine } from "./types";
import { birthDate, expiryDate, type Line1, type Line2 } from "./mrz";
import { confirmName, issueDate, numberPrinted, printedDates } from "./printed";

/** Three frames must give the very same second line. */
export const AGREE = 3;

type Count<T> = Map<string, { value: T; n: number }>;
const add = <T>(m: Count<T>, key: string, value: T) => {
  const e = m.get(key);
  if (e) e.n++;
  else m.set(key, { value, n: 1 });
};
const top = <T>(m: Count<T>) => [...m.values()].sort((a, b) => b.n - a.n)[0];

export const lineKey = (l: Line2) => [l.number, l.nationality, l.dob, l.sex, l.expiry, l.optional].join("|");

export class Tally {
  private whole: Count<Line2> = new Map();
  private names: Count<Line1> = new Map();
  private number: Count<Line2> = new Map();
  private dob: Count<string> = new Map();
  private expiry: Count<string> = new Map();
  private person: Count<Line2> = new Map();
  private printed: TextLine[][] = [];

  add(first: Line1 | null, second: Line2 | null, printed: TextLine[]) {
    if (second?.ok.all) this.watchForSwap(second);
    if (first) add(this.names, `${first.issuer}|${first.surname}|${first.givenNames}`, first);
    if (second) {
      if (second.ok.all) add(this.whole, lineKey(second), second);
      if (second.ok.number) add(this.number, second.number, second);
      if (second.ok.dob) add(this.dob, second.dob, second.dob);
      if (second.ok.expiry) add(this.expiry, second.expiry, second.expiry);
      add(this.person, `${second.nationality}|${second.sex}`, second);
    }
    if (first || second) this.printed = [...this.printed.slice(-5), printed];
  }

  /** The guest picked up someone else's passport. Start again rather than mix two people. */
  private watchForSwap(l: Line2) {
    const cur = top(this.whole)?.value;
    if (cur && cur.dob !== l.dob && cur.number !== l.number) this.reset();
  }

  reset() {
    for (const m of [this.whole, this.names, this.number, this.dob, this.expiry, this.person]) m.clear();
    this.printed = [];
  }

  /** The second line, once enough frames agree on every letter of it. */
  proven(): Line2 | null {
    const t = top(this.whole);
    return t && t.n >= AGREE ? t.value : null;
  }

  /** Some of it is certain even though the line as a whole never proves itself. */
  partly(): boolean {
    return [this.number, this.dob, this.expiry].filter((m) => (top(m as Count<unknown>)?.n ?? 0) >= AGREE).length >= 1 && this.names.size > 0;
  }

  private name(): { line: Line1 | null; sure: boolean } {
    const t = top(this.names);
    const total = [...this.names.values()].reduce((n, e) => n + e.n, 0);
    return { line: t?.value ?? null, sure: !!t && t.n >= 2 && t.n >= total * 0.5 };
  }

  draft(today: string, extra: TextLine[] = []): ScanDraft {
    const line = this.proven();
    const sure = <T>(m: Count<T>) => {
      const t = top(m);
      return t && t.n >= AGREE ? t.value : undefined;
    };
    const num = line ?? sure(this.number);
    const dobRaw = line?.dob ?? sure(this.dob);
    const expiryRaw = line?.expiry ?? sure(this.expiry);
    const person = line ?? sure(this.person);
    const { line: names, sure: namesSure } = this.name();
    // The clearest frame prints the most, so read the printed part from the richest one, plus the photo itself.
    const printed = [...extra, ...this.printed.flat()];
    // Passports with one name put it in either place. The site, and airlines asking for "given name", want it there.
    const single = !!names && !(names.surname && names.givenNames);
    const surname = confirmName(single ? "" : names?.surname ?? "", printed);
    const given = confirmName(single ? names.surname || names.givenNames : names?.givenNames ?? "", printed);
    const details: PassportDetails = {
      surname: surname.value,
      givenNames: given.value,
      number: num?.number ?? "",
      nationality: person?.nationality ?? names?.issuer ?? "",
      issuer: names?.issuer ?? "",
      dob: birthDate(dobRaw ?? "", today),
      sex: person?.sex ?? "X",
      expiresOn: expiryDate(expiryRaw ?? ""),
      issuedOn: "",
    };
    const dates = printedDates(printed.map((l) => l.text));
    if (details.expiresOn) details.issuedOn = issueDate(dates, details.dob, details.expiresOn, today);

    const confirm: Field[] = [], missing: Field[] = [];
    const notes: ScanDraft["notes"] = [];
    const place = details.number ? numberPrinted(details.number, printed) : "no";
    const ask = (f: Field, have: boolean, doubt: boolean) => (have ? doubt && confirm.push(f) : missing.push(f));
    // Some letters share a check value (Z and P, L and 1), so the code line alone can't settle them. The printed number can.
    ask("number", !!details.number, num?.numberDoubt ? place !== "exact" : place !== "exact" && place !== "close");
    ask("dob", !!details.dob, false);
    ask("expiresOn", !!details.expiresOn, false);
    ask("nationality", !!details.nationality, !person);
    if (!person) missing.push("sex");
    if (details.surname) ask("surname", true, !surname.seen && !namesSure);
    ask("givenNames", !!details.givenNames, !!names?.cut || (!given.seen && !namesSure));
    ask("issuedOn", !!details.issuedOn, true);
    if (names?.cut) notes.push("name-cut");
    if (single && details.givenNames) notes.push("single-name");
    if (dobRaw?.includes("<")) notes.push("partial-dob");
    if (place === "longer") notes.push("longer-number");
    return { details, confirm, missing, notes };
  }
}

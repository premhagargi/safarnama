/** Remembers what each frame read, and says when enough of them agree. Kept in memory only. */
import type { Field, PassportDetails, ScanDraft, TextLine } from "./types";
import { birthDate, expiryDate, type Line1, type Line2 } from "./mrz";
import { confirmName, issueDate, numberPrinted, onOneLine, printedDates, splitByPrint } from "./printed";

/** Three frames must give the very same second line. Slow readers may ask for fewer live ones, as the photo is always read once more. */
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

  constructor(private agree = AGREE) {}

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
    return t && t.n >= this.agree ? t.value : null;
  }

  /** Some of it is certain even though the line as a whole never proves itself. */
  partly(): boolean {
    return [this.number, this.dob, this.expiry].filter((m) => (top(m as Count<unknown>)?.n ?? 0) >= this.agree).length >= 1 && this.names.size > 0;
  }

  /** Readers skip fillers more often than they make them up, so a reading with the double filler between the names beats one without. */
  private bestName(): Line1 | null {
    const split = (l: Line1) => Number(!!l.surname && !!l.givenNames);
    return [...this.names.values()].sort((a, b) => split(b.value) - split(a.value) || b.n - a.n)[0]?.value ?? null;
  }

  draft(today: string, extra: TextLine[] = []): ScanDraft {
    const line = this.proven();
    const sure = <T>(m: Count<T>) => {
      const t = top(m);
      return t && t.n >= this.agree ? t.value : undefined;
    };
    const num = line ?? sure(this.number);
    const dobRaw = line?.dob ?? sure(this.dob);
    const expiryRaw = line?.expiry ?? sure(this.expiry);
    const person = line ?? sure(this.person);
    const names = this.bestName();
    // The clearest frame prints the most, so read the printed part from the richest one, plus the photo itself.
    const printed = [...extra, ...this.printed.flat()];
    // Passports with one name put it in either place. The site, and airlines asking for "given name", want it there.
    const single = !!names && !(names.surname && names.givenNames);
    const surname = confirmName(single ? "" : names?.surname ?? "", printed);
    const given = confirmName(single ? names.surname || names.givenNames : names?.givenNames ?? "", printed);
    // One name of several words may really be two names whose filler was misread, unless the page prints it in one go.
    const together = !single || onOneLine(given.value, printed);
    const unsure = !given.seen || !together || (!!surname.value && !surname.seen);
    const split = unsure && names ? splitByPrint(`${names.surname} ${names.givenNames}`, printed) : null;
    const details: PassportDetails = {
      surname: split?.surname ?? surname.value,
      givenNames: split?.givenNames ?? given.value,
      number: num?.number ?? "",
      nationality: person?.nationality ?? names?.issuer ?? "",
      issuer: names?.issuer ?? "",
      dob: birthDate(dobRaw ?? "", today),
      sex: person?.sex ?? "X",
      expiresOn: expiryDate(expiryRaw ?? ""),
      issuedOn: "",
    };
    const dates = printedDates(printed.map((l) => l.text));
    // Worn code lines, but the printed expiry can be read: use it and ask. Only when there is no doubt which date it is.
    const ahead = dates.filter((d) => d > today);
    const fromPrint = !details.expiresOn && ahead.length === 1;
    if (fromPrint) details.expiresOn = ahead[0] ?? "";
    if (details.expiresOn) details.issuedOn = issueDate(dates, details.dob, details.expiresOn, today);

    const confirm: Field[] = [], missing: Field[] = [];
    const notes: ScanDraft["notes"] = [];
    const place = details.number ? numberPrinted(details.number, printed) : "no";
    const ask = (f: Field, have: boolean, doubt: boolean) => (have ? doubt && confirm.push(f) : missing.push(f));
    // Some letters share a check value (Z and P, L and 1), so the code line alone can't settle them. The printed number can.
    ask("number", !!details.number, num?.numberDoubt ? place !== "exact" : place !== "exact" && place !== "close");
    ask("dob", !!details.dob, false);
    ask("expiresOn", !!details.expiresOn, fromPrint);
    ask("nationality", !!details.nationality, !person);
    if (!person) missing.push("sex");
    // No check digit covers a name, so unless the page prints the very same one, the guest decides.
    if (details.surname) ask("surname", true, !!split || !surname.seen);
    ask("givenNames", !!details.givenNames, !!split || !!names?.cut || !given.seen || !together);
    ask("issuedOn", !!details.issuedOn, true);
    if (names?.cut) notes.push("name-cut");
    if (single && !split && details.givenNames) notes.push("single-name");
    if (dobRaw?.includes("<")) notes.push("partial-dob");
    if (place === "longer") notes.push("longer-number");
    return { details, confirm, missing, notes };
  }
}

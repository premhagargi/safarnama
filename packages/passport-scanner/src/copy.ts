/** Every line a guest reads while scanning. One tip, one action, in plain words. */
import type { Field, FieldProblem, Hint } from "./core";

export type Say = { title: string; more: string };
const poss = (name: string) => (/s$/i.test(name) ? `${name}’` : `${name}’s`);
export const passportOf = (name?: string) => (name ? `${poss(name)} passport` : "Your passport");

/** The bar above already says whose passport it is. */
export const ready: Say = { title: "Show us the photo page.", more: "Lay it flat. The picture takes itself." };
export const reading: Say = { title: "Hold it there.", more: "Reading the two lines at the bottom." };
export const taking: Say = { title: "Keep still.", more: "Taking the picture now." };
export const got: Say = { title: "Got it. Put the passport down.", more: "Next, check it against the photo." };
export const missed: Say = { title: "That photo didn’t come out.", more: "Try once more in better light, or type it in." };

const SIDES = {
  left: { title: "Move your phone left.", more: "The edge of the page is cut off." },
  right: { title: "Move your phone right.", more: "The edge of the page is cut off." },
  top: { title: "Move your phone up.", more: "The top of the page is cut off." },
  bottom: { title: "Move your phone down.", more: "We need the two lines at the bottom." },
  back: { title: "Move your phone back.", more: "The whole page has to fit." },
} as const;

export function tip(h: Hint, name?: string): Say {
  const first = h.wording === 1;
  switch (h.problem) {
    case "not-passport":
      return { title: "That isn’t a passport.", more: name ? `Open ${poss(name)} passport at the photo.` : "Open the passport at the photo." };
    case "aadhaar":
      return { title: "That’s an Aadhaar card.", more: "We need the passport, and don’t keep Aadhaar." };
    case "wrong-page":
      return { title: "Turn to the photo page.", more: "This is a different page of the passport." };
    case "dark":
      return first ? { title: "It’s too dark to read.", more: "Turn on the light, or go somewhere brighter." } : { title: "It still needs more light.", more: "Next to a window or under a lamp works best." };
    case "cut-off":
      return SIDES[h.detail === "code" || h.detail === "" ? "back" : h.detail];
    case "far":
      return first ? { title: "Come a little closer.", more: "Fill the frame with the page." } : { title: "Closer still.", more: "The page should reach both sides of the frame." };
    case "covered":
      return { title: "Something covers the lines.", more: "Move your thumb off the bottom." };
    case "glare":
      if (!first) return { title: "Try away from the light.", more: "Turn so the lamp or window is behind you." };
      return { title: "Tilt your phone back a little.", more: h.detail === "code" ? "Light is covering the two lines." : "Light is shining on the page." };
    case "tilted":
      return { title: "Hold your phone flat above it.", more: "The page looks slanted from here." };
    case "blurry":
      return first ? { title: "Hold still for a moment.", more: "The letters are blurred." } : { title: "Wipe the camera lens.", more: "Then hold still over the page." };
  }
}

export const FIELD: Record<Field, string> = { surname: "Surname", givenNames: "Given names", number: "Passport no.", nationality: "Nationality", dob: "Date of birth", sex: "Sex", issuedOn: "Date of issue", expiresOn: "Date of expiry" };
const IN_LINE: Record<Field, string> = { surname: "surname", givenNames: "given names", number: "passport number", nationality: "nationality", dob: "date of birth", sex: "sex", issuedOn: "date of issue", expiresOn: "date of expiry" };
const plural = (f: Field) => f === "givenNames";
export const ask = (f: Field) => (plural(f) ? "Does the photo say the given names are" : `Does the photo say the ${IN_LINE[f]} is`);
export const worn = (f: Field): Say => ({ title: `We couldn’t read the ${IN_LINE[f]}.`, more: "Type it as it’s printed on the page." });
export const typeIt = (f: Field) => `${FIELD[f]}, as printed`;

export const wrong = (f: Field, p: FieldProblem): string => {
  switch (p) {
    case "empty":
      return f === "sex" ? "Choose what’s printed under Sex." : `Enter the ${IN_LINE[f]}.`;
    case "letters":
      return "Use only the letters printed on the passport.";
    case "number":
      return "A passport number has 5 to 14 letters and digits.";
    case "date":
      return "That date doesn’t exist. Check the day and month.";
    case "future":
      return f === "dob" ? "The date of birth can’t be in the future." : "The date of issue can’t be in the future.";
    case "order":
      return "The passport must be issued before it expires, and after birth.";
    case "past":
      return "This passport has expired.";
  }
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** 9 March 2023, or 9 Mar 2023. Spelled out, so nobody swaps the day and the month. */
export function longDate(iso: string, short = false): string {
  const [y, m, d] = iso.split("-").map(Number);
  const month = MONTHS[(m ?? 1) - 1] ?? "";
  return y && m && d ? `${d} ${short ? month.slice(0, 3) : month} ${y}` : "";
}
export const SEX = { F: "Female", M: "Male", X: "X" } as const;

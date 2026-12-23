/**
 * Draws the invented passports used for testing, at 16 pixels to the millimetre.
 * Every one is marked SAMPLE, belongs to nobody and copies no country's design.
 * Usage: node harness/pages.mjs <output folder>
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import sparticuz from "@sparticuz/chromium";

const out = path.resolve(process.argv[2] ?? "out/pages");
fs.mkdirSync(out, { recursive: true });

const val = (c) => (c === "<" ? 0 : /\d/.test(c) ? +c : c.charCodeAt(0) - 55);
const cd = (s) => [...s].reduce((a, c, i) => a + val(c) * [7, 3, 1][i % 3], 0) % 10;
const pad = (s, n) => (s + "<".repeat(n)).slice(0, n);
const mrz = (p) => {
  const names = p.code ?? `${p.surname}<<${p.given}`.replace(/ /g, "<");
  const n = pad(p.number, 9), o = pad(p.optional ?? "", 14);
  const a = n + cd(n), b = p.dob + cd(p.dob), c = p.expiry + cd(p.expiry), d = o + cd(o);
  return [pad(p.type ?? "P", 2) + pad(p.issuer, 3) + pad(names, 39), a + pad(p.issuer, 3) + b + p.sex + c + d + cd(a + b + c + d)];
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const code = (s, y, wear = []) => [...s].map((c, i) => `<text x="${(24 + i * 10.16).toFixed(2)}" y="${y}" font-family="DejaVu Sans Mono" font-size="15.6" fill="${wear.includes(i) ? "#f3ece0" : "#1d1c21"}">${esc(c)}</text>`).join("");
const face = `<rect x="20" y="44" width="122" height="156" rx="4" fill="#d9e3e2"/><path d="M28 200c2-38 24-54 53-54s51 16 53 54Z" fill="#8a4a5a"/><path d="M50 100c-4-32 12-48 31-48s36 16 31 50c-2 20 2 40 6 48H42c6-10 10-28 8-50Z" fill="#33272a"/><path d="M72 128h18v22c-4 8-14 8-18 0Z" fill="#b98262"/><ellipse cx="81" cy="104" rx="20" ry="26" fill="#c99473"/>`;
const waves = `<g stroke="#dfcfc0" fill="none">${[...Array(11)].map((_, i) => `<path d="M0 ${22 + i * 24}C120 ${4 + i * 24} 210 ${46 + i * 24} 320 ${20 + i * 24}S460 ${8 + i * 24} 500 ${28 + i * 24}"/>`).join("")}</g>`;
const field = (x, y, l, v, size = 12) => `<text x="${x}" y="${y}" font-size="7" fill="#7a6d63">${esc(l)}</text><text x="${x}" y="${y + 13}" font-size="${size}" font-weight="700" fill="#2b2a30">${esc(v)}</text>`;

/** Three arrangements of the same facts, since every country puts them somewhere else. */
const LAYOUTS = {
  a: (p) => `${face}${field(160, 52, "Surname", p.pSurname ?? p.surname)}${field(370, 52, "Passport No.", p.number)}${field(160, 84, "Given Name(s)", p.pGiven ?? p.given)}${field(160, 116, "Nationality", p.nat)}${field(290, 116, "Sex", p.sex === "<" ? "X" : p.sex)}${field(370, 116, "Date of Birth", p.pDob)}${field(160, 148, "Place of Birth", "SAMPLE CITY")}${field(160, 180, "Date of Issue", p.pIssue)}${field(370, 180, "Date of Expiry", p.pExpiry)}`,
  b: (p) => `<g transform="translate(338 0)">${face}</g>${field(24, 52, "Type/Type", "P")}${field(90, 52, "Code/Code", p.issuer)}${field(190, 52, "Passport No./No. du passeport", p.number)}${field(24, 84, "Surname/Nom", p.pSurname ?? p.surname)}${field(24, 114, "Given names/Prénoms", p.pGiven ?? p.given)}${field(24, 144, "Nationality/Nationalité", p.nat)}${field(190, 144, "Date of birth/Date de naissance", p.pDob)}${field(24, 174, "Sex/Sexe", p.sex === "<" ? "X" : p.sex)}${field(90, 174, "Place of birth/Lieu de naissance", "SAMPLE CITY")}${field(24, 204, "Date of issue/Date de délivrance", p.pIssue)}${field(190, 204, "Date of expiry/Date d’expiration", p.pExpiry)}`,
  c: (p) => `${face}${field(160, 48, "Name", `${p.pSurname ?? p.surname} ${p.pGiven ?? p.given}`.trim())}${field(160, 76, "Passport No.", p.number)}${field(330, 76, "Nationality", p.nat)}${field(160, 104, "Date of birth", p.pDob)}${field(330, 104, "Sex", p.sex)}${field(160, 132, "Date of issue", p.pIssue)}${field(330, 132, "Date of expiry", p.pExpiry)}${field(160, 160, "Authority", "SAMPLE OFFICE")}`,
};
const svg = (body, title) => `<svg viewBox="0 0 500 352" width="2000" height="1408" style="display:block;font-family:'Liberation Sans'"><rect width="500" height="352" fill="#f3ece0"/>${waves}<text x="20" y="27" font-size="13" font-weight="700" letter-spacing="2" fill="#9c1f37">${title}</text><text x="480" y="27" text-anchor="end" font-size="8" fill="#7a6d63">Not a real document</text>${body}</svg>`;
const passport = (p) => {
  const [a, b] = mrz(p);
  return svg(`${LAYOUTS[p.layout](p)}<text x="250" y="258" text-anchor="middle" font-size="34" font-weight="800" letter-spacing="14" fill="#c42746" opacity=".15">SAMPLE</text><rect y="266" width="500" height="86" fill="#faf6ee"/>${code(a, 291.5)}${code(b, 317, p.wear)}`, "SAMPLE PASSPORT");
};

const PEOPLE = {
  india: { layout: "a", issuer: "IND", nat: "INDIAN", surname: "SAMPLE", given: "ASHA MEERA", number: "Z1234560", dob: "940814", sex: "F", expiry: "330308", pDob: "14/08/1994", pIssue: "09/03/2023", pExpiry: "08/03/2033" },
  indiaTwo: { layout: "a", issuer: "IND", nat: "INDIAN", surname: "SAMPLE", given: "RAVI", number: "AB123450", dob: "880229", sex: "M", expiry: "351130", pDob: "29/02/1988", pIssue: "01/12/2025", pExpiry: "30/11/2035" },
  indiaOneName: { layout: "a", issuer: "IND", nat: "INDIAN", surname: "", given: "LAKSHMI", number: "K7654321", dob: "710505", sex: "F", expiry: "290919", pDob: "05/05/1971", pIssue: "20/09/2019", pExpiry: "19/09/2029" },
  germany: { layout: "b", issuer: "D", nat: "DEUTSCH", surname: "MUELLER", pSurname: "MÜLLER", given: "JOERG", pGiven: "JÖRG", number: "C01X00T47", dob: "750101", sex: "M", expiry: "290630", pDob: "01.01.1975", pIssue: "01.07.2019", pExpiry: "30.06.2029" },
  france: { layout: "b", issuer: "FRA", nat: "FRANÇAISE", surname: "DE LA TOUR", given: "HELENE", pGiven: "HÉLÈNE", number: "14AV12345", dob: "690911", sex: "F", expiry: "300115", pDob: "11 09 1969", pIssue: "16 01 2020", pExpiry: "15 01 2030" },
  spain: { layout: "b", issuer: "ESP", nat: "ESPAÑOLA", surname: "MUNOZ ESPANOLA", pSurname: "MUÑOZ ESPAÑOLA", given: "CARMEN", number: "ZAB000254", dob: "800101", sex: "F", expiry: "300601", optional: "A9999999900", pDob: "01 01 1980", pIssue: "01 06 2020", pExpiry: "01 06 2030" },
  uk: { layout: "b", issuer: "GBR", nat: "BRITISH CITIZEN", surname: "SAMPLE", given: "ANGELA ZOE", number: "533380006", dob: "881204", sex: "F", expiry: "300927", pDob: "04 DEC /DEC 88", pIssue: "28 SEP /SEPT 20", pExpiry: "27 SEP /SEPT 30" },
  uae: { layout: "a", issuer: "ARE", nat: "UNITED ARAB EMIRATES", surname: "AL SAMPLE", given: "MARYAM", number: "P12345678", dob: "910503", sex: "F", expiry: "310502", pDob: "03/05/1991", pIssue: "03/05/2021", pExpiry: "02/05/2031" },
  singapore: { layout: "c", issuer: "SGP", nat: "SINGAPORE CITIZEN", surname: "", code: "TAN<MEI<LING", given: "TAN MEI LING", number: "K1234567E", dob: "850612", sex: "F", expiry: "320611", optional: "S8512345A", pDob: "12 JUN 1985", pIssue: "11 JUN 2022", pExpiry: "11 JUN 2032" },
  thailand: { layout: "b", issuer: "THA", nat: "THAI", surname: "SOMSAK", given: "ANONG", number: "AA1234567", dob: "930722", sex: "F", expiry: "340721", optional: "1234567890123", pDob: "22 JUL 1993", pIssue: "22 JUL 2024", pExpiry: "21 JUL 2034" },
  malaysia: { layout: "c", issuer: "MYS", nat: "MALAYSIA", surname: "", code: "NUR<AISYAH<BINTI<AHMAD", given: "NUR AISYAH BINTI AHMAD", number: "A12345678", dob: "960214", sex: "F", expiry: "290213", optional: "960214015678", pDob: "14 FEB 1996", pIssue: "13 FEB 2024", pExpiry: "13 FEB 2029" },
  vietnam: { layout: "b", issuer: "VNM", nat: "VIỆT NAM", surname: "NGUYEN", pSurname: "NGUYỄN", given: "THI MINH", pGiven: "THỊ MINH", number: "C1234567", dob: "870930", sex: "F", expiry: "330929", optional: "012345678901", pDob: "30/09/1987", pIssue: "29/09/2023", pExpiry: "29/09/2033" },
};
const worn = { ...PEOPLE.india, wear: [21, 22, 23, 24, 25, 26, 27] };

const lines = (rows, y0 = 60, step = 26) => rows.map((t, i) => `<text x="24" y="${y0 + i * step}" font-size="12" fill="#2b2a30">${esc(t)}</text>`).join("");
const EXTRA = {
  worn: passport(worn),
  back: svg(lines(["Name of Father / Legal Guardian", "MOHAN SAMPLE", "Name of Mother", "GEETA SAMPLE", "Name of Spouse", "Address", "12 SAMPLE STREET, SAMPLE CITY", "Old Passport No. with Date and Place of Issue", "File No.", "SA0000000000000"]), "SAMPLE PAGE"),
  aadhaar: svg(`${face}${lines(["Government of India", "Asha Meera Sample", "DOB: 14/08/1994", "FEMALE", "0000 0000 0000", "AADHAAR SAMPLE"].map((t) => `                    ${t}`), 60, 30).replace(/x="24"/g, 'x="170"')}`, "SAMPLE CARD"),
  idcard: svg(`${code("I<UTOD231458907<<<<<<<<<<<<<<<", 250)}${code("7408122F1204159UTO<<<<<<<<<<<6", 276)}${code("ERIKSSON<<ANNA<MARIA<<<<<<<<<<", 302)}${lines(["IDENTITY CARD", "ERIKSSON", "ANNA MARIA"], 70, 30)}`, "SAMPLE CARD"),
  visa: svg(`${lines(["VISA", "SAMPLE CITY", "Valid from 01/01/2026"], 70, 30)}${code("V<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<", 291.5)}${code("L8988901C4XXX4009078F96121096ZE184226B<<<<<<", 317)}`, "SAMPLE VISA"),
};

const browser = await chromium.launch({ executablePath: await sparticuz.executablePath(), args: sparticuz.args, headless: true });
const tab = await browser.newPage({ viewport: { width: 2000, height: 1408 } });
const all = { ...Object.fromEntries(Object.entries(PEOPLE).map(([k, p]) => [k, passport(p)])), ...EXTRA };
for (const [name, body] of Object.entries(all)) {
  await tab.setContent(`<body style="margin:0">${body}</body>`);
  await tab.screenshot({ path: path.join(out, `${name}.png`) });
}
await browser.close();
fs.writeFileSync(path.join(out, "people.json"), JSON.stringify(Object.fromEntries(Object.entries(PEOPLE).map(([k, p]) => [k, { lines: mrz(p), ...p }])), null, 1));
console.log(Object.keys(all).length, "pages");

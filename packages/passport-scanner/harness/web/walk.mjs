/**
 * Walks the scanning screens the way a guest would and checks each step. Start serve.mjs first.
 * Usage: node harness/web/walk.mjs [port] [only]
 */
import os from "node:os";
import { chromium } from "playwright-core";
import sparticuz from "@sparticuz/chromium";

const port = process.argv[2] ?? 4600, only = process.argv[3];
const browser = await chromium.launch({ executablePath: await sparticuz.executablePath(), args: sparticuz.args, headless: true });
const results = [];

async function guest(name, query, steps, size = [360, 780]) {
  if (only && (only.startsWith("-") ? new RegExp(only.slice(1)).test(name) : !new RegExp(only).test(name))) return;
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // Notes every heading the guest sees, and when, plus the height of the panel round it.
  await page.addInitScript(() => {
    window.seen = [];
    setInterval(() => {
      const h = document.querySelector('[role="heading"]');
      const text = h?.textContent ?? "";
      const last = window.seen.at(-1);
      if (text && last?.text !== text) window.seen.push({ text, at: Math.round(performance.now()), tall: Math.round(h.parentElement.parentElement.getBoundingClientRect().height) });
    }, 40);
  });
  const t = {
    page,
    see: (text, ms = 12000) => page.getByText(text, { exact: false }).first().waitFor({ timeout: ms }),
    tap: (label) => page.getByRole("button", { name: label, exact: false }).first().click({ timeout: 5000 }),
    log: () => page.evaluate(() => window.log ?? []),
    seen: () => page.evaluate(() => window.seen),
    is: (ok, what) => {
      if (!ok) throw new Error(what);
    },
    /** Nothing is cut off at the sides, no words are cut short, and nothing to press is under 44 high. */
    async fits() {
      const bad = await page.evaluate(() => {
        const out = [], w = innerWidth;
        for (const e of document.querySelectorAll('[role="button"],[role="heading"],[dir="auto"],input')) {
          const r = e.getBoundingClientRect();
          if (!r.width || getComputedStyle(e).opacity === "0") continue;
          if (r.left < -1 || r.right > w + 1) out.push(`off the side: ${e.textContent || e.ariaLabel}`);
          if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow === "hidden") out.push(`cut short: ${e.textContent}`);
          if (e.matches('[role="button"],input') && r.height < 43.5) out.push(`too small to press: ${e.textContent || e.ariaLabel} ${Math.round(r.height)}`);
          if (e.matches('[role="button"]') && !(e.ariaLabel || e.textContent)) out.push("a button with no name");
        }
        return out;
      });
      if (bad.length) throw new Error([...new Set(bad)].join("; "));
    },
  };
  try {
    await page.goto(`http://127.0.0.1:${port}/?${query}`);
    const note = await steps(t);
    if (errors.length) throw new Error(`page errors: ${errors[0]}`);
    results.push(["pass", name, note ?? ""]);
  } catch (e) {
    await page.screenshot({ path: `${os.tmpdir()}/walk-${name.replace(/\W+/g, "-")}.png` }).catch(() => undefined);
    results.push(["FAIL", name, e.message.split("\n")[0]]);
  }
  await context.close();
}

const saved = async (t) => (await t.log()).find(([, w]) => w === "saved")?.[2];
const jobs = [
  () => guest("scan, check and save", "film=good", async (t) => {
    await t.see("Got it.");
    await t.see("9 March 2023?");
    await t.fits();
    await t.tap("Yes, it does");
    await t.see("Does everything match the photo?");
    await t.fits();
    await t.tap("Yes, save it");
    await t.see("saved");
    const s = await saved(t);
    t.is(s.surname === "SAMPLE" && s.givenNames === "ASHA MEERA" && s.number === "Z1234560" && s.nationality === "Indian" && s.nationalityCode === "IND" && s.dob === "1994-08-14" && s.sex === "F" && s.issuedOn === "2023-03-09" && s.expiresOn === "2033-03-08" && s.photo, `saved ${JSON.stringify(s)}`);
    const log = await t.log();
    t.is(log.some(([, w]) => w === "discardAll"), "photo left behind");
    return `picture taken ${(log.find(([, w]) => w === "photo")[0] / 1000).toFixed(1)} s after opening`;
  }),
  () => guest("change a date, with a mistake first", "film=good", async (t) => {
    await t.see("9 March 2023?");
    await t.tap("Change it");
    const box = (n) => t.page.getByLabel(`Date of issue, ${n}`);
    await box("day").fill("31");
    await box("month").fill("02");
    await box("year").fill("2023");
    await t.fits();
    await t.tap("Use this");
    await t.see("That date doesn’t exist.");
    await box("day").fill("10");
    await box("month").fill("03");
    await t.tap("Use this");
    await t.see("10 Mar 2023");
    await t.tap("Yes, save it");
    await t.see("saved");
    t.is((await saved(t)).issuedOn === "2023-03-10", "wrong date saved");
  }),
  () => guest("change a name from the list, then cancel", "film=good", async (t) => {
    await t.see("9 March 2023?");
    await t.tap("Surname, SAMPLE");
    await t.page.getByLabel("Surname, as printed").fill("Sampleton");
    await t.tap("Cancel");
    await t.see("9 March 2023?");
    await t.tap("Surname, SAMPLE");
    await t.page.getByLabel("Surname, as printed").fill("Sampleton");
    await t.tap("Use this");
    await t.tap("Yes, it does");
    await t.tap("Yes, save it");
    await t.see("saved");
    t.is((await saved(t)).surname === "SAMPLETON", "name not saved");
  }),
  () => guest("saving fails, then works", "film=good&save=fail", async (t) => {
    await t.see("9 March 2023?");
    await t.tap("Yes, it does");
    await t.tap("Yes, save it");
    await t.see("That didn’t save.");
    await t.tap("Save again");
    await t.see("saved");
  }),
  () => guest("see the whole photo, scan again, take it again", "film=good", async (t) => {
    await t.see("Got it.");
    await t.tap("Take it again");
    await t.see("9 March 2023?");
    await t.page.getByLabel("See all of it", { exact: false }).click();
    await t.page.getByLabel("Zoom back in", { exact: false }).click();
    await t.tap("Scan again");
    await t.see("Got it.");
    await t.see("9 March 2023?");
    await t.tap("Back");
    await t.page.waitForFunction(() => window.log.filter(([, w]) => w === "photo").length === 4);
  }),
  () => guest("expiry and name notes", "film=good&ends=2032-12-01&booked=Rohan%20Rao", async (t) => {
    await t.see("9 March 2023?");
    await t.tap("Yes, it does");
    await t.see("needs it to last until 1 June 2033");
    await t.see("The booking says Rohan Rao");
  }),
  ...["Type it in", "Upload a photo", "Close"].map((b) => () => guest(`press ${b}`, "film=empty-table", async (t) => {
    await t.see("Show us the photo page.");
    await t.fits();
    await t.tap(b);
    await t.see({ "Type it in": "typing", "Upload a photo": "uploading", Close: "closed" }[b]);
  })),
  () => guest("too dark, turn on the light", "film=dark", async (t) => {
    await t.see("It’s too dark to read.");
    await t.fits();
    await t.page.getByRole("button", { name: "Turn on the light" }).click();
    await t.page.getByRole("button", { name: "Turn the light off" }).waitFor();
    await t.see("Got it.");
  }),
  () => guest("camera permission asked, then given", "film=good&access=ask", async (t) => {
    await t.see("Scan it instead of typing.");
    await t.fits();
    await t.tap("Use the camera");
    await t.see("Got it.");
  }),
  () => guest("camera permission refused", "film=good&access=ask&say=no", async (t) => {
    await t.tap("Use the camera");
    await t.see("The camera is turned off.");
    await t.fits();
    await t.tap("Type it in");
    await t.see("typing");
  }),
  () => guest("camera won’t open", "film=good&fault=camera-unavailable", async (t) => {
    await t.see("The camera didn’t open.");
    await t.fits();
    await t.tap("Try the camera again");
    await t.see("The camera didn’t open.");
  }),
  () => guest("nothing works for 10 seconds, take it myself", "film=blurry-stays&speed=2", async (t) => {
    await t.see("Hold still for a moment.");
    await t.see("Wipe the camera lens.");
    await t.see("Take it myself");
    await t.fits();
    await t.tap("Take it myself");
    await t.see("That photo didn’t come out.", 4000);
  }),
  () => guest("worn page, check what the print says", "film=worn&speed=1.5", async (t) => {
    await t.see("Got most of it.", 16000);
    await t.fits();
    await t.see("9 March 2023?", 8000);
    await t.tap("Yes, it does");
    await t.see("8 March 2033?");
    await t.tap("Change it");
    for (const [n, v] of [["day", "8"], ["month", "3"], ["year", "2034"]]) await t.page.getByLabel(`Date of expiry, ${n}`).fill(v);
    await t.fits();
    await t.tap("Use this");
    await t.tap("Yes, save it");
    await t.see("saved");
    t.is((await saved(t)).expiresOn === "2034-03-08", "wrong expiry saved");
  }),
  ...[["Tilt your phone back a little.", "glare-on-code"], ["Tilt your phone back a little.", "glare-on-photo"], ["Hold your phone flat above it.", "tilted"], ["Hold your phone flat above it.", "tilted-side"], ["Hold your phone flat above it.", "turned"], ["Hold still for a moment.", "shaking"], ["Hold still for a moment.", "blurry"], ["Move your phone right.", "cut-right"], ["Move your phone down.", "cut-bottom"], ["Move your phone back.", "too-close"], ["Come a little closer.", "too-far"], ["Something covers the lines.", "finger"]].map(([tip, film]) => () =>
    guest(`tip: ${film}`, `film=${film}`, async (t) => {
      await t.see(tip);
      await t.see("Got it.");
      const seen = (await t.seen()).filter((s, i, all) => s.at < (all.find((x) => x.text.startsWith("Got it"))?.at ?? 1e9));
      const tips = seen.filter((s) => !/photo page\.|Hold it there|Keep still/.test(s.text));
      t.is(tips.every((s) => s.text === tip), `other tips showed: ${tips.map((s) => s.text)}`);
      t.is(tips.length === 1, `the tip came and went ${tips.length} times`);
      return `shown ${((tips[0].at - seen[0].at) / 1000).toFixed(1)} s in`;
    })),
  ...[["That isn’t a passport.", "id-card"], ["That isn’t a passport.", "visa"], ["That’s an Aadhaar card.", "aadhaar"], ["Turn to the photo page.", "back-page"]].map(([tip, film]) => () =>
    guest(`tip: ${film}`, `film=${film}`, async (t) => {
      await t.see(tip);
      await t.page.waitForTimeout(2500);
      t.is(!(await t.log()).some(([, w]) => w === "photo"), "it took a picture");
      t.is((await t.seen()).at(-1).text === tip, `ended on ${(await t.seen()).at(-1).text}`);
    })),
  ...[[320, 568, 1], [320, 568, 1.3], [320, 640, 2], [360, 640, 1], [360, 780, 2], [390, 844, 1.3], [430, 932, 1]].map(([w, h, text]) => () =>
    guest(`fits ${w}x${h}, text ${text}`, `film=glare-on-code&text=${text}&name=Christopher`, async (t) => {
      await t.see("Tilt your phone back a little.");
      await t.fits();
      await t.see("Got it.");
      await t.fits();
      await t.see("9 March 2023?");
      await t.fits();
      await t.tap("Yes, it does");
      await t.see("Does everything match");
      await t.fits();
      const scan = (await t.seen()).filter((s) => !/2023|match/.test(s.text));
      const tall = new Set(scan.map((s) => s.tall));
      t.is(tall.size === 1, `the panel changed height: ${[...tall]}`);
    }, [w, h])),
];
// Every tip, on a small phone with the largest text: the panel must hold still.
jobs.push(...["dark", "back-page", "aadhaar", "id-card", "finger", "turned", "cut-bottom", "blurry-stays", "too-far"].map((film) => () =>
  guest(`fits large text: ${film}`, `film=${film}&text=2`, async (t) => {
    await t.page.waitForTimeout(film === "blurry-stays" ? 8500 : 4200);
    await t.fits();
    const seen = await t.seen();
    const tall = new Set(seen.map((s) => s.tall));
    t.is(tall.size === 1, `the panel changed height: ${seen.map((s) => `${s.text} ${s.tall}`)}`);
    t.is(seen.length > 1, "no tip showed");
  }, [320, 640])));
const lanes = 3;
let next = 0;
await Promise.all(Array.from({ length: lanes }, async () => { while (next < jobs.length) await jobs[next++](); }));
await browser.close();
for (const r of results.sort()) console.log(r.join(" | "));
process.exitCode = results.some(([v]) => v === "FAIL") ? 1 : 0;

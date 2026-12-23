/** Records three guests using the scanning screens, for a moving preview. Usage: node harness/web/preview.mjs <out folder> [port] */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import sparticuz from "@sparticuz/chromium";

const out = path.resolve(process.argv[2] ?? "out/preview"), port = process.argv[3] ?? 4600;
const press = (page, name) => page.getByRole("button", { name }).first().click();
const clips = {
  glare: ["film=glare-on-code", async (p) => {
    await p.getByText("9 March 2023?").waitFor({ timeout: 20000 });
    await p.waitForTimeout(1500);
    await press(p, "Yes, it does");
    await p.waitForTimeout(1500);
    await press(p, "Yes, save it");
    await p.waitForTimeout(700);
  }],
  dark: ["film=dark&name=Rohan", async (p) => {
    await p.getByText("too dark").waitFor();
    await p.waitForTimeout(1100);
    await press(p, "Turn on the light");
    await p.getByText("9 March 2023?").waitFor({ timeout: 20000 });
    await p.waitForTimeout(1200);
    await press(p, "Change it");
    await p.waitForTimeout(500);
    for (const [n, v] of [["day", "10"], ["month", "03"], ["year", "2023"]]) await p.getByLabel(`Date of issue, ${n}`).pressSequentially(v, { delay: 120 });
    await p.waitForTimeout(500);
    await press(p, "Use this");
    await p.waitForTimeout(1500);
  }],
  worn: ["film=worn&speed=1.2&name=Meera", async (p) => {
    await p.getByText("9 March 2023?").waitFor({ timeout: 25000 });
    await p.waitForTimeout(1000);
    await press(p, "Yes, it does");
    await p.getByText("8 March 2033?").waitFor();
    await p.waitForTimeout(1400);
    await press(p, "Yes, it does");
    await p.waitForTimeout(1500);
  }],
};
const browser = await chromium.launch({ executablePath: await sparticuz.executablePath(), args: sparticuz.args, headless: true });
for (const [name, [query, act]] of Object.entries(clips)) {
  const dir = path.join(out, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1.5 })).newPage();
  await page.addInitScript(() => addEventListener("pointerdown", (e) => {
    const d = document.createElement("div");
    d.style.cssText = `position:fixed;left:${e.clientX - 20}px;top:${e.clientY - 20}px;width:40px;height:40px;border-radius:50%;background:#27262d55;z-index:99;pointer-events:none;transition:opacity .4s .2s`;
    document.body.append(d);
    requestAnimationFrame(() => (d.style.opacity = "0"));
  }, true));
  await page.goto(`http://127.0.0.1:${port}/?${query}`);
  const cast = await page.context().newCDPSession(page);
  const times = [];
  cast.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    fs.writeFileSync(path.join(dir, `${String(times.length).padStart(4, "0")}.jpg`), Buffer.from(data, "base64"));
    times.push(metadata.timestamp);
    void cast.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
  });
  await cast.send("Page.startScreencast", { format: "jpeg", quality: 92, everyNthFrame: 1 });
  await act(page);
  await cast.send("Page.stopScreencast");
  fs.writeFileSync(path.join(dir, "times.json"), JSON.stringify(times.map((t) => t - times[0])));
  console.log(name, times.length, (times.at(-1) - times[0]).toFixed(1));
}
await browser.close();

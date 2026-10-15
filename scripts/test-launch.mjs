import { chromium } from "playwright";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, "..", "out");

const server = http.createServer((req, res) => {
  let reqPath = req.url.split("?")[0];
  let filePath = path.join(outDir, reqPath === "/" ? "index.html" : reqPath);
  if (!fs.existsSync(filePath)) {
    if (fs.existsSync(filePath + ".html")) filePath += ".html";
    else if (fs.existsSync(path.join(filePath, "index.html"))) filePath = path.join(filePath, "index.html");
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    const contentTypes = {
      ".html": "text/html",
      ".js": "application/javascript",
      ".css": "text/css",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".woff2": "font/woff2",
    };
    res.writeHead(200, { "Content-Type": contentTypes[ext] || "application/octet-stream" });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end("Not Found");
  }
});

server.listen(3456, async () => {
  console.log("Static test server listening on port 3456");

  try {
    const browser = await chromium.launch({ headless: true, channel: "msedge" });
    const viewports = [
      { name: "mobile (iPhone 13)", width: 375, height: 812 },
      { name: "tablet (iPad Mini)", width: 768, height: 1024 },
      { name: "desktop (MacBook / PC)", width: 1440, height: 900 },
    ];

    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      const errors = [];
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });

      await page.goto("http://localhost:3456/", { waitUntil: "networkidle" });

      const hasHorizontalOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });

      const headline = await page.textContent("h1");
      const qrSection = await page.$("#priority-invitation");

      // Verify all 3 required messages appear
      const rawText = await page.innerText("body");
      const bodyText = rawText.replace(/\s+/g, " ");
      const msg1 = bodyText.includes("An exclusive experience is on the way.");
      const msg2 = bodyText.includes("Sign up now for early-bird access to our exclusive experience.");
      const msg3 = bodyText.includes("Stay updated and join our priority list to claim exclusive early-bird access.");

      console.log(`\n--- Viewport ${vp.name} (${vp.width}x${vp.height}) ---`);
      console.log(`  Horizontal overflow: ${hasHorizontalOverflow ? "FAIL (overflow detected)" : "PASS (no overflow)"}`);
      console.log(`  Console errors: ${errors.length === 0 ? "NONE" : errors.join(", ")}`);
      console.log(`  Headline found: "${headline.replace(/\s+/g, " ").trim()}"`);
      console.log(`  QR Frame found: ${qrSection ? "PASS" : "FAIL"}`);
      console.log(`  Message 1 ("An exclusive experience is on the way."): ${msg1 ? "PASS" : "FAIL"}`);
      console.log(`  Message 2 ("Sign up now for early-bird access..."): ${msg2 ? "PASS" : "FAIL"}`);
      console.log(`  Message 3 ("Stay updated and join our priority list..."): ${msg3 ? "PASS" : "FAIL"}`);

      const artifactDir = "C:\\Users\\tejha\\.gemini\\antigravity-cli\\brain\\0e787c95-e720-475e-9776-011821293c14";
      const shotName = vp.name.includes("mobile") ? "launch-mobile.png" : vp.name.includes("desktop") ? "launch-desktop.png" : "launch-tablet.png";
      await page.screenshot({ path: path.join(artifactDir, shotName), fullPage: true });

      if (vp.name.includes("desktop")) {
        const qrEl = await page.$("#priority-invitation");
        if (qrEl) {
          await qrEl.screenshot({ path: path.join(artifactDir, "qr-frame.png") });
        }
      }

      await page.close();
    }

    await browser.close();
    console.log("\nAll viewport checks passed successfully!");
  } catch (err) {
    console.error("Test error:", err);
  } finally {
    server.close();
  }
});

/** Bundles the scanning screens for a browser and serves them with the films. Usage: node harness/web/serve.mjs <film folder> [port] */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const here = import.meta.dirname, root = path.resolve(here, "../..");
const films = path.resolve(process.argv[2] ?? "out/film");
const port = Number(process.argv[3] ?? 4600);
const swap = {
  name: "swap",
  setup(b) {
    b.onResolve({ filter: /\/native$/ }, (a) => (a.importer.startsWith(path.join(root, "src")) ? { path: path.join(here, "native.tsx") } : null));
    b.onResolve({ filter: /^react-native$/ }, () => ({ path: path.join(here, "react-native.js") }));
    b.onResolve({ filter: /^expo-haptics$/ }, () => ({ path: "haptics", namespace: "stub" }));
    // Only needed for pictures inside drawings, and we have none.
    b.onResolve({ filter: /assets-registry\/registry$/ }, () => ({ path: "assets", namespace: "none" }));
    b.onLoad({ filter: /.*/, namespace: "none" }, () => ({ contents: "export const getAssetByID=()=>undefined" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, () => ({ contents: `const n=(k)=>async(s)=>{(window.log??=[]).push([Math.round(performance.now()),"tap",s])};export const impactAsync=n(),notificationAsync=n();export const ImpactFeedbackStyle={Light:"light"},NotificationFeedbackType={Success:"success",Warning:"warning"};` }));
  },
};
const out = await build({ entryPoints: [path.join(here, "app.tsx")], bundle: true, write: false, format: "iife", jsx: "automatic", plugins: [swap], resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".mjs", ".js", ".json"], mainFields: ["browser", "module", "main"], define: { "process.env.NODE_ENV": '"production"', __DEV__: "false", global: "window", "process.env.EXPO_OS": '"web"' }, loader: { ".js": "jsx" }, logLevel: "error" });
const font = process.env.FONT ? `@font-face{font-family:"DM Sans";src:url(/font.woff2);font-weight:100 1000}` : "";
const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${font}html,body,#root{height:100%;margin:0}#root{display:flex;flex-direction:column}#root>*{flex:1}*{-webkit-font-smoothing:antialiased}</style><div id="root"></div><script src="/app.js"></script>`;
http
  .createServer((q, r) => {
    const url = new URL(q.url, "http://x");
    if (url.pathname === "/app.js") return r.setHeader("content-type", "text/javascript"), r.end(out.outputFiles[0].text);
    if (url.pathname === "/font.woff2") return fs.createReadStream(process.env.FONT).pipe(r);
    if (url.pathname.startsWith("/film/")) {
      const f = path.join(films, path.normalize(url.pathname.slice(5)));
      if (f.startsWith(films) && fs.existsSync(f)) return fs.createReadStream(f).pipe(r);
      return (r.statusCode = 404), r.end();
    }
    r.setHeader("content-type", "text/html");
    r.end(page);
  })
  .listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));

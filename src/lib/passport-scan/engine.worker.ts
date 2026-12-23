/// <reference lib="webworker" />
/**
 * Reads passport pictures away from the page, so the camera never stutters. Everything it needs is served by our own
 * site, and nothing it is given ever leaves the browser.
 */
import * as ort from "onnxruntime-web/wasm";
import { LETTERS } from "./letters";
import type { Answer, Ask } from "./protocol";
import { readText, type Models, type Run } from "./reader";

const say = (a: Answer) => self.postMessage(a);

/** Sizes once unpacked, so the bar moves evenly however the files were squeezed on the way. */
const FILES = {
  engine: { url: () => new URL("../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm", import.meta.url), size: 14_848_852 },
  finder: { url: () => new URL("./models/finder.onnx", import.meta.url), size: 1_248_617 },
  reader: { url: () => new URL("./models/reader.onnx", import.meta.url), size: 4_507_930 },
};
const TOTAL = Object.values(FILES).reduce((n, f) => n + f.size, 0);

class DownloadFailed extends Error {}

function downloader() {
  let got = 0;
  return async ({ url, size }: (typeof FILES)["engine"]): Promise<Uint8Array> => {
    try {
      const res = await fetch(url());
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const parts: Uint8Array[] = [];
      for (const reader = res.body.getReader(); ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        say({ kind: "loading", share: Math.min(0.98, got / TOTAL) });
      }
      const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0) || size);
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.length;
      }
      return out;
    } catch {
      throw new DownloadFailed();
    }
  };
}

const runner = (s: ort.InferenceSession): Run => async (input, dims) => {
  const tensor = new ort.Tensor("float32", input, dims);
  const out = (await s.run({ [s.inputNames[0]]: tensor }))[s.outputNames[0]];
  return { data: out.data as Float32Array, dims: out.dims };
};

async function load(): Promise<Models> {
  const get = downloader();
  const [engine, finder, reader] = await Promise.all([get(FILES.engine), get(FILES.finder), get(FILES.reader)]);
  // More threads would need headers that stop maps and photos from other sites loading.
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = engine;
  const open = (model: Uint8Array) => ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  const find = runner(await open(finder)), read = runner(await open(reader));
  return { find, read, letters: LETTERS };
}

const models = load();
models.then(
  () => say({ kind: "ready" }),
  (e: unknown) => say({ kind: "broken", why: e instanceof DownloadFailed ? "download" : "browser" }),
);

/** One picture at a time, in the order they came. */
let queue: Promise<unknown> = models.catch(() => undefined);
self.onmessage = ({ data: ask }: MessageEvent<Ask>) => {
  queue = queue.then(async () => {
    try {
      const picture = { data: new Uint8ClampedArray(ask.data), width: ask.width, height: ask.height };
      say({ kind: "lines", id: ask.id, lines: await readText(picture, await models, ask.effort, ask.known) });
    } catch {
      say({ kind: "failed", id: ask.id });
    }
  });
};

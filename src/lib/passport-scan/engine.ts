/** The page's side of the reader: starts the worker, reports how far the download is, and passes pictures over. */
import type { TextLine } from "@passport/core/types";
import type { Box, Pixels } from "./pixels";
import type { Answer, Ask } from "./protocol";
import type { Effort } from "./reader";

export type Trouble = "download" | "browser";

export class Engine {
  private worker: Worker;
  private waiting = new Map<number, { done(l: TextLine[]): void; fail(e: Error): void }>();
  private next = 1;
  /** Settles once the first picture can be read. */
  readonly ready: Promise<void>;

  constructor(onLoading: (share: number) => void) {
    this.worker = new Worker(new URL("./engine.worker.ts", import.meta.url), { type: "module", name: "passport-reader" });
    this.ready = new Promise((ok, no) => {
      this.worker.onerror = () => no(new EngineError("browser"));
      this.worker.onmessage = ({ data }: MessageEvent<Answer>) => {
        if (data.kind === "loading") onLoading(data.share);
        else if (data.kind === "ready") ok();
        else if (data.kind === "broken") no(new EngineError(data.why));
        else this.answer(data);
      };
    });
    // Whoever needs it handles it. This only keeps an early close from being reported as a crash.
    this.ready.catch(() => undefined);
  }

  read(p: Pixels, effort: Effort, known: Box[] = []): Promise<TextLine[]> {
    const id = this.next++;
    return new Promise((done, fail) => {
      this.waiting.set(id, { done, fail });
      const ask: Ask = { id, data: p.data.buffer as ArrayBuffer, width: p.width, height: p.height, effort, known };
      this.worker.postMessage(ask, [ask.data]);
    });
  }

  close() {
    this.worker.terminate();
    this.waiting.clear();
  }

  private answer(a: Extract<Answer, { id: number }>) {
    const w = this.waiting.get(a.id);
    this.waiting.delete(a.id);
    if (a.kind === "lines") w?.done(a.lines);
    else w?.fail(new Error("unread"));
  }
}

export class EngineError extends Error {
  constructor(readonly why: Trouble) {
    super(why);
  }
}

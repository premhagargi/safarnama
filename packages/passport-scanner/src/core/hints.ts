/**
 * Decides which one tip to show, and for how long. A tip appears only once its
 * cause has lasted, stays long enough to read, and goes when the cause does.
 */
import { PROBLEMS, type Problem } from "./types";
import type { Side } from "./look";

export type Hint = { problem: Problem; detail: Detail; /** 2 once the first wording hasn't helped for a while. */ wording: 1 | 2 };
export type Detail = "" | "back" | Side | "code";

export const TIMING = { settle: 1500, window: 700, slowWindow: 1200, share: 0.6, hold: 1600, clear: 500, reword: 5000 };

/** These accuse the guest of holding the wrong thing, so they wait longer to be sure. */
const SLOW = new Set<Problem>(["not-passport", "aadhaar", "wrong-page"]);

type Seen = { at: number; problems: Partial<Record<Problem, true>>; detail: Partial<Record<Problem, Detail>> };

export class HintKeeper {
  private seen: Seen[] = [];
  private start: number | null = null;
  private shownAt = 0;
  private lastTrue = 0;
  current: Hint | null = null;

  step(s: Seen): Hint | null {
    this.start ??= s.at;
    this.seen = [...this.seen, s].filter((x) => s.at - x.at <= TIMING.slowWindow);
    if (s.at - this.start < TIMING.settle) return null;
    const cur = this.current;
    if (cur && s.problems[cur.problem]) this.lastTrue = s.at;
    if (cur && s.at - this.shownAt < TIMING.hold) return cur;
    const next = PROBLEMS.find((p) => this.lasting(p, s.at));
    if (cur) {
      const gone = s.at - this.lastTrue >= TIMING.clear;
      const outranked = next && PROBLEMS.indexOf(next) < PROBLEMS.indexOf(cur.problem);
      if (!gone && !outranked) return this.refresh(cur, s.at);
      this.current = null;
    }
    if (next) {
      this.current = { problem: next, detail: this.detail(next), wording: 1 };
      this.shownAt = this.lastTrue = s.at;
    }
    return this.current;
  }

  clear() {
    this.current = null;
    this.seen = [];
  }

  private refresh(cur: Hint, at: number): Hint {
    const detail = this.detail(cur.problem);
    if (detail !== cur.detail) {
      this.shownAt = at;
      this.current = { ...cur, detail, wording: 1 };
    } else if (cur.wording === 1 && at - this.shownAt >= TIMING.reword) this.current = { ...cur, wording: 2 };
    return this.current ?? cur;
  }

  private lasting(p: Problem, now: number): boolean {
    const span = SLOW.has(p) ? TIMING.slowWindow : TIMING.window;
    const w = this.seen.filter((x) => now - x.at <= span);
    const oldest = w[0];
    if (w.length < 3 || !oldest || now - oldest.at < span * 0.75) return false;
    return w.filter((x) => x.problems[p]).length >= w.length * TIMING.share;
  }

  private detail(p: Problem): Detail {
    const tally = new Map<Detail, number>();
    for (const x of this.seen) if (x.problems[p]) tally.set(x.detail[p] ?? "", (tally.get(x.detail[p] ?? "") ?? 0) + 1);
    return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  }
}

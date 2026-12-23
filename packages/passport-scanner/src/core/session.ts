/** One scan from opening the camera to a checked photo. Feed it frames; it says what the screen should do. */
import type { Frame, Problem, Quad, ScanDraft } from "./types";
import { LIMITS, look, ready, type Look, type Side, type View } from "./look";
import { HintKeeper, type Detail, type Hint } from "./hints";
import { distance } from "./page";
import { findSpots, type Spots } from "./spots";
import { lineKey, Tally } from "./tally";

export type Phase = "looking" | "reading" | "shoot" | "done" | "worn";

export type ScanState = {
  phase: Phase;
  hint: Hint | null;
  /** Where the page is, as shares of the frame. Null when it isn't found. */
  quad: Quad | null;
  /** Show "Take it myself" from here on. */
  offerSelf: boolean;
  /** Show every other way to do it from here on. */
  offerAll: boolean;
  /** Quarter turn the reader should try next, for pages held upside down or sideways. */
  turn: 0 | 90 | 180 | 270;
  draft: ScanDraft | null;
  /** Where details sit on the photographed page. */
  spots: Spots;
};

export const PATIENCE = { self: 10_000, all: 20_000, worn: 7_000 };
const WHOLE: View = { left: 0, top: 0, right: 1, bottom: 1 };
const TURNS = [180, 90, 270] as const;

export class ScanSession {
  private hints = new HintKeeper();
  private tally: Tally;
  private start: number | null = null;
  private last: Look | null = null;
  /** What the reading before this one found, for readers so slow that one odd reading would fill a whole hint window. */
  private before: Look["problems"] = {};
  private reading: Look["problems"] = {};
  private steady = 0;
  private lastFound = -Infinity;
  private clearSince: number | null = null;
  private frames = 0;
  private glareShown = false;
  private hasText = false;
  private state: ScanState = { phase: "looking", hint: null, quad: null, offerSelf: false, offerAll: false, turn: 0, draft: null, spots: {} };

  /** `agree`: how many live frames must say the same before the photo. */
  constructor(private today: string, private view: View = WHOLE, agree?: number) {
    this.tally = new Tally(agree);
  }

  get current() {
    return this.state;
  }

  push(f: Frame): ScanState {
    if (this.state.phase !== "looking" && this.state.phase !== "reading") return this.state;
    this.start ??= f.at;
    if (!f.repeat) this.frames++;
    const l = look(f, this.view);
    const turned = !!f.turn && !readable(l);
    if (readable(l)) this.lastFound = f.at;
    const waited = f.at - this.start;
    const base = {
      ...this.state,
      offerSelf: waited >= PATIENCE.self,
      offerAll: waited >= PATIENCE.all,
      turn: f.repeat ? this.state.turn : this.nextTurn(f, l),
    };
    // A sideways try that found nothing says nothing about the picture.
    if (turned) return (this.state = base);

    this.relax(l);
    this.sureOfCover(f, l);
    this.hasText = l.text;
    if (!f.repeat) this.track(l, f.width);
    if (!f.repeat && this.steady >= 0) this.tally.add(l.first, l.second, l.printed);
    const proven = this.tally.proven();
    const shoot = proven && ready(l) && this.steady >= 1 && l.second && lineKey(l.second) === lineKey(proven);
    const hint = shoot ? null : this.hints.step({ at: l.at, problems: l.problems, detail: details(l) });
    if (hint?.problem === "glare") this.glareShown = true;
    this.last = l;
    if (!shoot && this.isWorn(l)) return (this.state = { ...base, phase: "worn", hint: null, quad: share(l, f), draft: this.tally.draft(this.today) });
    if (shoot) this.hints.clear();
    return (this.state = { ...base, phase: shoot ? "shoot" : l.second || l.first ? "reading" : "looking", hint, quad: share(l, f) });
  }

  /** Not yet: the phone moved just before the photo. The next frame that sits well asks again. */
  wait() {
    if (this.state.phase === "shoot" || this.state.phase === "worn") this.state = { ...this.state, phase: "reading" };
  }

  /**
   * The full photo, read again. It must say the same as the frames did. "again" means keep scanning.
   * When the guest pressed the button themselves, whatever could be read is kept and the rest is asked for.
   */
  photo(f: Frame, byHand = false): "done" | "worn" | "again" {
    const l = look(f, WHOLE);
    this.tally.add(l.first, l.second, l.printed);
    const proven = this.tally.proven() ?? (byHand && l.second?.ok.all ? l.second : null);
    const same = !!proven && !!l.second?.ok.all && lineKey(l.second) === lineKey(proven);
    const clean = same && !l.problems.glare && !l.problems.blurry;
    if (clean || (byHand && same)) {
      if (!this.tally.proven()) for (let i = 0; i < 2; i++) this.tally.add(l.first, l.second, l.printed);
      return this.finish("done", l, f);
    }
    if (byHand && this.tally.partly()) {
      return this.finish("worn", l, f);
    }
    this.steady = 0;
    this.state = { ...this.state, phase: "looking" };
    return "again";
  }

  private finish<P extends "done" | "worn">(phase: P, l: Look, f: Frame): P {
    const draft = this.tally.draft(this.today, l.printed);
    this.state = { ...this.state, phase, hint: null, quad: share(l, f), draft, spots: findSpots(draft.details, l.printed, l.page) };
    return phase;
  }

  /** After a glare tip the guest is meant to tilt the phone, so allow more tilt before complaining about that too. */
  private relax(l: Look) {
    if (this.glareShown && l.page && l.page.tilt < LIMITS.tiltAfterGlare && Math.abs(l.page.turn) <= LIMITS.turn) delete l.problems.tilted;
  }

  /** "Something covers the lines" can also be one bad reading, so a slow reader has to find it twice. */
  private sureOfCover(f: Frame, l: Look) {
    if (f.repeat === undefined) return;
    if (!f.repeat) {
      this.before = this.reading;
      this.reading = { ...l.problems };
    }
    if (!this.before.covered || this.before.far) delete l.problems.covered;
  }

  private track(l: Look, width: number) {
    const a = this.last?.page, b = l.page;
    if (!b) {
      this.steady = 0;
      return;
    }
    const moved = a ? distance(a.center, b.center) + Math.abs(a.letter - b.letter) * 20 : width;
    this.steady = moved < width * 0.04 ? this.steady + 1 : 0;
  }

  /** The page sits well and yet a line never proves itself: the passport is worn, and more waiting won't help. */
  private isWorn(l: Look): boolean {
    const bad = (Object.keys(l.problems) as Problem[]).filter((p) => p !== "covered" && p !== "blurry");
    if (!l.page || bad.length) {
      if (bad.length) this.clearSince = null;
      return false;
    }
    this.clearSince ??= l.at;
    return l.at - this.clearSince >= PATIENCE.worn && !this.tally.proven() && this.tally.partly();
  }

  private nextTurn(f: Frame, l: Look): ScanState["turn"] {
    if (readable(l)) return (f.turn ?? 0) as ScanState["turn"];
    if (f.at - this.lastFound < 1200 || f.at - (this.start ?? 0) < 1200 || this.frames % 4 !== 0) return 0;
    return TURNS[(this.frames / 4) % 3] ?? 0;
  }

  /** Whether any writing is in view, for screen reader guidance. */
  get seesText() {
    return this.hasText;
  }
}

/** Some reading of the code lines makes sense this way up. A page read upside down can have a shape but no sense. */
const readable = (l: Look) => !!l.second && (l.second.ok.number || l.second.ok.dob || l.second.ok.expiry);

function details(l: Look): Partial<Record<Problem, Detail>> {
  const has = (s: Side) => l.outside.includes(s);
  const both = (has("left") && has("right")) || (has("top") && has("bottom")) || l.outside.length > 1;
  return { "cut-off": both ? "back" : l.outside[0] ?? "back", glare: l.onCode ? "code" : "", covered: "code" };
}

const share = (l: Look, f: Frame): Quad | null => l.page && (l.page.quad.map((p) => ({ x: p.x / f.width, y: p.y / f.height })) as Quad);

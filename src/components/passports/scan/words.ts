/** What the scanning screen says. Tips come from the app's scanner, so both say the same thing. */
import * as app from "@passport/copy";
import type { Problem } from "@passport/core";
import type { Fault, Stage } from "@/lib/passport-scan/use-scanner";

export type Mood = "calm" | "help" | "done";
export type Say = app.Say & { mood: Mood };

const calm = (s: app.Say): Say => ({ ...s, mood: "calm" });
const help = (title: string, more: string): Say => ({ title, more, mood: "help" });

const FAULTS: Record<Fault, Say> = {
  denied: help("The camera is turned off.", "Allow it for this site in your browser’s settings, or use one of these."),
  "no-camera": help("We can’t open a camera here.", "Take a photo of the page, or type it in."),
  busy: help("The camera didn’t open.", "Another app may be using it. Close that, then try again."),
  download: help("That didn’t load.", "Check your connection, then try again."),
  browser: help("This browser can’t read passports.", "Type it in, or try again in a newer browser."),
};

export function forCamera(stage: Stage, loading: boolean, name?: string): Say {
  switch (stage.name) {
    case "opening":
      return calm({ title: "Opening the camera.", more: "If your browser asks, choose Allow." });
    case "checking":
      return calm({ title: "Got the photo.", more: "Reading it now. This takes a few seconds." });
    case "got":
      return { ...(stage.scan.worn ? { title: "Got most of it.", more: "Next, check the part that was hard to read." } : app.got), mood: "done" };
    case "fault":
      return FAULTS[stage.fault];
    case "looking":
      if (loading) return calm({ title: app.ready.title, more: "Getting the reader ready. It’s about 8 MB, once." });
      if (stage.hint) return { ...app.tip(stage.hint, name), mood: "help" };
      if (stage.missed) return { ...app.missed, mood: "help" };
      return calm(stage.reading ? app.reading : app.ready);
  }
}

export const reading: Say = calm({ title: "Reading your photo.", more: "This takes a few seconds." });
export const fault = (f: "download" | "browser"): Say => FAULTS[f];

/** A photo can't be moved, so these say what to do with the next one. */
export function unread(p: Problem | null): Say {
  if (p === "aadhaar" || p === "not-passport" || p === "wrong-page") {
    const t = app.tip({ problem: p, detail: "", wording: 1 });
    return help(t.title, p === "wrong-page" ? "Choose a photo of the page with the picture on it." : p === "aadhaar" ? t.more : "Choose a photo of the passport’s photo page.");
  }
  const why: Partial<Record<Problem, string>> = {
    blurry: "It’s a little blurred. Try a sharper one.",
    glare: "Light is covering part of the page. Try one without it.",
    far: "The page is small in it. Try one taken closer.",
    dark: "It’s too dark. Try one taken in better light.",
    "cut-off": "Part of the page is cut off. Try one with all of it.",
  };
  return help("We couldn’t read that photo.", (p && why[p]) || "Try one with the whole page in it, flat and sharp.");
}

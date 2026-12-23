/** Plays the films through the scanner and writes what a guest would have seen to seen.txt. Run: FILM=<folder> npx vitest run --config harness/vitest.config.mts */
import fs from "node:fs";
import path from "node:path";
import { it } from "vitest";
import { ScanSession, look, type Frame } from "../src/core";

const dir = process.env.FILM ?? "out/film";
export function play(file: string) {
  const { frames } = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as { frames: (Frame & { turned180?: Frame["lines"] })[] };
  const s = new ScanSession("2026-12-23");
  const events: string[] = [];
  let last = "", turn = 0;
  for (const f of frames) {
    const seen: Frame = turn && f.turned180 ? { ...f, turn, lines: turn === 180 ? f.turned180 : [] } : f;
    const st = s.push(seen);
    turn = st.turn;
    const say = st.phase === "shoot" || st.phase === "worn" ? st.phase.toUpperCase() : st.hint ? `${st.hint.problem}${st.hint.detail ? `:${st.hint.detail}` : ""}${st.hint.wording > 1 ? "(2)" : ""}` : "-";
    if (say !== last) events.push(`${(f.at / 1000).toFixed(2)} ${say}`);
    last = say;
    if (st.phase === "shoot") {
      const next = frames[frames.indexOf(f) + 1] ?? f;
      const r = s.photo(next.turned180 && turn ? { ...next, turn, lines: next.turned180 } : next);
      events.push(`photo ${r}`);
      if (r !== "again") {
        const d = s.current.draft!;
        events.push(JSON.stringify(d.details), `ask:${d.confirm} missing:${d.missing} notes:${d.notes}`);
        break;
      }
    }
    if (st.phase === "worn") { events.push(JSON.stringify(st.draft)); break; }
  }
  return { events, frames };
}
it("plays every film", () => {
  const out: string[] = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    const { events, frames } = play(f);
    out.push(`\n== ${f}`, ...events.map((e) => `  ${e}`));
    if (process.env.DETAIL) for (const fr of frames.filter((_, i) => i % 4 === 0)) {
      const l = look(fr, { left: 0, top: 0, right: 1, bottom: 1 });
      out.push(`     ${fr.at} ${Object.keys(l.problems)} ${l.outside} letter=${l.page?.letter.toFixed(1)} tilt=${l.page?.tilt.toFixed(2)} turn=${l.page?.turn.toFixed(1)} sharp=${l.light.sharp.toFixed(3)} peak=${l.light.peak.toFixed(0)} con=${l.light.contrast} hot=${l.light.hot.toFixed(3)} n=${fr.lines.length} ok=${l.second ? JSON.stringify(l.second.ok) : null} 1=${l.first?.surname}`);
    }
  }
  fs.writeFileSync(path.join(dir, "seen.txt"), out.join("\n"));
});

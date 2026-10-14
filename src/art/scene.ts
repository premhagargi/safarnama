/**
 * ONEX "engraved night" art system.
 *
 * Every destination gets one scene in a single, consistent style:
 * a deep environmental ground, a graticule (the Meridian idea, as a map),
 * topographic contour hairlines, a low moon, and the destination's
 * landmark drawn as champagne line-art over a solid silhouette, finished
 * with film grain and a vignette.
 *
 * These are deliberate, art-directed stand-ins for photography (plan §7
 * tiers R/G). When commissioned photos arrive they replace the scene in
 * hero/stay/food slots; the scene stays as card art and section texture.
 *
 * Pure string output (no React, no imports with runtime cost) so the same
 * code renders inside pages and inside scripts/og.mts for share images.
 * viewBox is 1000×1000 with `slice`, so any aspect ratio crops from the
 * centre: keep motifs within x 250–750 and y 300–760.
 */

export interface SceneInput {
  slug: string;
  accent: string;
  ground: string;
  motif: string;
}

export interface SceneOptions {
  /** Horizontal offset of the landmark in viewBox units (e.g. 180 pushes it right). */
  shift?: number;
  /** Scale the landmark around its base centre. */
  scale?: number;
  /** Omit the moon (e.g. on small thumbnails). */
  moon?: boolean;
  /** Unique id suffix when the same destination renders twice with different options. */
  idSuffix?: string;
  /**
   * Crop the 1000×1000 canvas to a horizontal band [y, height] before
   * slicing — used for very wide heroes so the horizon stays in frame.
   */
  crop?: [number, number];
  /** Override preserveAspectRatio (default slice). */
  fit?: "slice" | "meet";
  title?: string;
}

const CH = "#C7A86B"; // champagne
const IV = "#E8E0D2"; // ivory

/* ── small helpers ─────────────────────────────────────────── */
const f = (n: number) => Math.round(n * 10) / 10;

function mix(hexA: string, hexB: string, t: number): string {
  const a = hexA.replace("#", "");
  const b = hexB.replace("#", "");
  const ch = (i: number) =>
    Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
      .toString(16)
      .padStart(2, "0");
  return `#${ch(0)}${ch(2)}${ch(4)}`;
}

function onion(x0: number, x1: number, yb: number): string {
  const w = x1 - x0;
  const xc = (x0 + x1) / 2;
  return `M${f(x0)} ${f(yb)} C${f(x0 - w * 0.35)} ${f(yb - w * 0.6)} ${f(xc - w * 0.18)} ${f(yb - w * 1.0)} ${f(xc)} ${f(
    yb - w * 1.4
  )} C${f(xc + w * 0.18)} ${f(yb - w * 1.0)} ${f(x1 + w * 0.35)} ${f(yb - w * 0.6)} ${f(x1)} ${f(yb)} Z`;
}

function pointedArch(x0: number, x1: number, spring: number, base: number, rise: number): string {
  const xm = (x0 + x1) / 2;
  return `M${f(x0)} ${f(base)} L${f(x0)} ${f(spring)} Q${f(x0)} ${f(spring - rise * 0.75)} ${f(xm)} ${f(
    spring - rise
  )} Q${f(x1)} ${f(spring - rise * 0.75)} ${f(x1)} ${f(spring)} L${f(x1)} ${f(base)}`;
}

function roundArch(x0: number, x1: number, spring: number, base: number): string {
  const r = (x1 - x0) / 2;
  return `M${f(x0)} ${f(base)} L${f(x0)} ${f(spring)} A${f(r)} ${f(r)} 0 0 1 ${f(x1)} ${f(spring)} L${f(x1)} ${f(base)} Z`;
}

/** Deterministic pseudo-random for repeatable textures. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/* ── motifs: return SVG inner markup; `g` is the silhouette fill ── */
type Motif = (g: string, accent: string) => string;

const MOTIFS: Record<string, Motif> = {
  /* Hyderabad — Charminar, frontal */
  charminar: (g) => {
    const stroke = `stroke="${CH}" stroke-width="1.6" stroke-linejoin="round"`;
    let s = "";
    // upper storey: a second, narrower arcade (no central dome on Charminar)
    s += `<rect x="384" y="462" width="232" height="58" fill="${g}" ${stroke}/>`;
    for (let i = 0; i < 8; i++) {
      const x0 = 396 + i * 27;
      s += `<path d="${pointedArch(x0, x0 + 17, 500, 516, 18)}" fill="none" ${stroke} stroke-width="1.1" opacity=".8"/>`;
    }
    let topMerlons = "";
    for (let x = 392; x < 608; x += 14) topMerlons += `M${x} 462 v-8 h7 v8 `;
    s += `<path d="${topMerlons}" fill="${g}" ${stroke}/>`;
    // body
    s += `<rect x="362" y="520" width="276" height="240" fill="${g}" ${stroke}/>`;
    // balcony ledge between storeys
    s += `<rect x="356" y="516" width="288" height="8" fill="${g}" ${stroke}/>`;
    // upper gallery of small arches
    s += `<line x1="362" y1="562" x2="638" y2="562" ${stroke} opacity=".8"/>`;
    for (let i = 0; i < 9; i++) {
      const x0 = 378 + i * 28;
      s += `<path d="${pointedArch(x0, x0 + 18, 548, 560, 16)}" fill="none" ${stroke} stroke-width="1.1" opacity=".85"/>`;
    }
    // great arch
    s += `<path d="${pointedArch(424, 576, 650, 760, 92)}" fill="${mix(g, "#000000", 0.35)}" ${stroke}/>`;
    s += `<path d="${pointedArch(440, 560, 652, 760, 74)}" fill="none" ${stroke} stroke-width="1" opacity=".55"/>`;
    // side bays
    s += `<path d="${pointedArch(380, 412, 690, 760, 30)}" fill="none" ${stroke} stroke-width="1.1" opacity=".8"/>`;
    s += `<path d="${pointedArch(588, 620, 690, 760, 30)}" fill="none" ${stroke} stroke-width="1.1" opacity=".8"/>`;
    // minarets
    for (const x0 of [338, 632]) {
      const x1 = x0 + 30;
      s += `<rect x="${x0}" y="352" width="30" height="408" fill="${g}" ${stroke}/>`;
      for (const y of [560, 458, 396]) {
        s += `<rect x="${x0 - 6}" y="${y}" width="42" height="9" fill="${g}" ${stroke}/>`;
      }
      s += `<path d="${onion(x0 + 1, x1 - 1, 352)}" fill="${g}" ${stroke}/>`;
      s += `<line x1="${x0 + 15}" y1="312" x2="${x0 + 15}" y2="294" ${stroke}/>`;
      // fluting
      s += `<line x1="${x0 + 10}" y1="420" x2="${x0 + 10}" y2="760" stroke="${CH}" stroke-width=".7" opacity=".45"/>`;
      s += `<line x1="${x0 + 20}" y1="420" x2="${x0 + 20}" y2="760" stroke="${CH}" stroke-width=".7" opacity=".45"/>`;
    }
    return s;
  },

  /* Hampi — balanced boulders and the stone chariot */
  hampi: (g) => {
    const stroke = `stroke="${CH}" stroke-width="1.5"`;
    let s = "";
    // distant ridge
    s += `<path d="M0 690 C120 640 200 610 300 640 C380 600 460 630 520 615 C620 580 700 620 800 600 C880 590 940 620 1000 610 L1000 760 L0 760 Z" fill="${mix(
      g,
      "#ffffff",
      0.04
    )}" stroke="${CH}" stroke-width="1" opacity=".7"/>`;
    const boulders: [number, number, number, number][] = [
      [230, 712, 96, 70], [318, 650, 70, 58], [276, 592, 52, 44], [372, 724, 56, 40],
      [770, 700, 104, 78], [690, 730, 58, 34], [812, 612, 62, 50], [760, 566, 34, 28],
    ];
    for (const [cx, cy, rx, ry] of boulders) {
      s += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${g}" ${stroke}/>`;
      s += `<path d="M${cx - rx * 0.55} ${cy - ry * 0.2} Q${cx - rx * 0.1} ${cy - ry * 0.75} ${cx + rx * 0.5} ${cy - ry * 0.45}" fill="none" stroke="${CH}" stroke-width=".8" opacity=".4"/>`;
    }
    // chariot plinth
    s += `<path d="M418 760 L418 712 L582 712 L582 760 M408 760 L592 760" fill="${g}" ${stroke}/>`;
    s += `<path d="M430 722 H570 M430 732 H570" stroke="${CH}" stroke-width=".8" opacity=".5"/>`;
    // body
    s += `<rect x="446" y="618" width="108" height="94" fill="${g}" ${stroke}/>`;
    s += `<path d="M460 632 h80 v66 h-80 Z" fill="none" stroke="${CH}" stroke-width=".9" opacity=".6"/>`;
    // wheels
    for (const cx of [446, 554]) {
      s += `<circle cx="${cx}" cy="724" r="30" fill="${g}" ${stroke}/>`;
      s += `<circle cx="${cx}" cy="724" r="7" fill="none" ${stroke}/>`;
      for (let a = 0; a < 8; a++) {
        const r = (a * Math.PI) / 4;
        s += `<line x1="${f(cx + Math.cos(r) * 8)}" y1="${f(724 + Math.sin(r) * 8)}" x2="${f(cx + Math.cos(r) * 28)}" y2="${f(
          724 + Math.sin(r) * 28
        )}" stroke="${CH}" stroke-width=".9" opacity=".7"/>`;
      }
    }
    // tiered roof
    const tiers: [number, number, number][] = [[436, 564, 618], [452, 548, 596], [466, 534, 574], [478, 522, 553]];
    for (const [x0, x1, y] of tiers) {
      s += `<path d="M${x0} ${y} L${x0 + 8} ${y - 22} L${x1 - 8} ${y - 22} L${x1} ${y} Z" fill="${g}" ${stroke}/>`;
    }
    s += `<path d="${onion(488, 512, 531)}" fill="${g}" ${stroke}/>`;
    return s;
  },

  /* Gokarna — karst towers, headland, the sea */
  gokarna: (g) => {
    const stroke = `stroke="${CH}" stroke-width="1.5" stroke-linejoin="round"`;
    let s = "";
    // Yana towers
    s += `<path d="M180 760 L200 650 L214 610 L206 560 L226 500 L240 420 L252 360 L262 330 L276 372 L284 430 L300 470 L296 520 L314 580 L326 640 L340 760 Z" fill="${g}" ${stroke}/>`;
    s += `<path d="M300 760 L318 640 L330 560 L344 500 L358 470 L370 506 L378 560 L392 620 L404 760 Z" fill="${g}" ${stroke}/>`;
    s += `<path d="M236 470 L246 600 M262 360 L268 520 M344 520 L352 640" stroke="${CH}" stroke-width=".8" opacity=".45" fill="none"/>`;
    // headland on the right
    s += `<path d="M1000 520 C900 520 860 560 800 572 C740 584 700 620 664 650 C640 672 630 700 600 712 L600 760 L1000 760 Z" fill="${g}" ${stroke}/>`;
    s += `<path d="M960 560 C900 572 860 600 820 610 M900 610 C850 630 800 650 760 664" stroke="${CH}" stroke-width=".8" opacity=".4" fill="none"/>`;
    // shrine on the headland
    s += `<path d="M846 572 L846 548 L862 532 L878 548 L878 572" fill="${g}" ${stroke}/>`;
    // sea
    const r = rng(7);
    let waves = "";
    for (let y = 724; y < 760; y += 9) {
      for (let x = 410; x < 600; x += 46) {
        const w = 18 + r() * 18;
        waves += `M${f(x + r() * 10)} ${y} q${f(w / 2)} -4 ${f(w)} 0 `;
      }
    }
    s += `<path d="${waves}" stroke="${IV}" stroke-width=".9" opacity=".35" fill="none"/>`;
    return s;
  },

  /* Puducherry — shuttered colonial facade, lamp, bougainvillea */
  pondicherry: (g, accent) => {
    const stroke = `stroke="${CH}" stroke-width="1.5"`;
    let s = "";
    s += `<rect x="190" y="420" width="620" height="340" fill="${mix(g, "#ffffff", 0.03)}" ${stroke}/>`;
    s += `<path d="M178 420 H822 M184 432 H816 M190 708 H810" stroke="${CH}" stroke-width="1.1" opacity=".75"/>`;
    // pilasters
    for (const x of [236, 412, 588, 764]) s += `<path d="M${x} 432 V760" stroke="${CH}" stroke-width=".9" opacity=".55"/>`;
    // windows with louvred shutters
    for (const cx of [324, 500, 676]) {
      const x0 = cx - 52;
      const x1 = cx + 52;
      s += `<path d="${roundArch(x0, x1, 540, 700)}" fill="${mix(g, "#000000", 0.3)}" ${stroke}/>`;
      s += `<path d="M${cx} 488 V700" stroke="${CH}" stroke-width="1" opacity=".7"/>`;
      let louvres = "";
      for (let y = 548; y < 696; y += 9) louvres += `M${x0 + 6} ${y} H${x1 - 6} `;
      s += `<path d="${louvres}" stroke="${CH}" stroke-width=".6" opacity=".45"/>`;
      s += `<path d="M${x0 - 10} 704 H${x1 + 10}" stroke="${CH}" stroke-width="1.3"/>`;
    }
    // lamp post
    s += `<path d="M880 760 V560 M864 560 H896 L890 520 H870 Z M880 520 V506" fill="${g}" ${stroke}/>`;
    s += `<circle cx="880" cy="542" r="22" fill="${CH}" opacity=".08"/>`;
    // bougainvillea cascade
    const r = rng(11);
    const bloom = mix(accent, "#e0567a", 0.55);
    let dots = "";
    for (let i = 0; i < 160; i++) {
      const t = r();
      const x = 150 + t * 220 + r() * 40;
      const y = 380 + Math.pow(t, 0.6) * 160 + r() * 70 - t * 30;
      const rad = 2 + r() * 5;
      dots += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="${r() > 0.82 ? CH : bloom}" opacity="${f(0.45 + r() * 0.5)}"/>`;
    }
    s += dots;
    s += `<path d="M150 400 C210 430 250 470 290 520 C310 545 330 590 340 630" stroke="${CH}" stroke-width=".9" opacity=".5" fill="none"/>`;
    return s;
  },

  /* Coorg — layered estate hills, mist, coffee branch */
  coorg: (g) => {
    let s = "";
    const layers = [
      { d: "M0 560 C120 500 220 470 330 510 C430 545 520 470 640 455 C760 440 860 500 1000 470 L1000 760 L0 760 Z", t: 0.12 },
      { d: "M0 620 C140 580 260 600 380 570 C500 540 600 600 720 585 C840 570 920 600 1000 590 L1000 760 L0 760 Z", t: 0.06 },
      { d: "M0 690 C160 660 280 680 420 655 C560 630 680 680 820 660 C900 650 960 665 1000 660 L1000 760 L0 760 Z", t: 0 },
    ];
    for (const L of layers) s += `<path d="${L.d}" fill="${mix(g, "#ffffff", L.t)}" stroke="${CH}" stroke-width="1.2" opacity=".95"/>`;
    // estate rows on the middle hill
    let rows = "";
    for (let i = 0; i < 7; i++) rows += `M${380 + i * 6} ${612 + i * 9} C${480 + i * 4} ${590 + i * 9} ${600} ${618 + i * 8} ${700 - i * 6} ${606 + i * 8} `;
    s += `<path d="${rows}" stroke="${CH}" stroke-width=".6" opacity=".35" fill="none"/>`;
    // mist
    s += `<path d="M60 600 H420 M520 548 H900 M160 640 H560 M640 628 H980" stroke="${IV}" stroke-width="1" opacity=".18" stroke-linecap="round"/>`;
    // bungalow
    s += `<path d="M560 586 L600 566 L640 586 Z M568 586 H632 V604 H568 Z" fill="${g}" stroke="${CH}" stroke-width="1.2"/>`;
    // coffee branch, foreground
    s += `<path d="M1010 840 C900 780 820 730 700 700 C640 686 600 690 560 700" stroke="${CH}" stroke-width="1.8" fill="none"/>`;
    const leaf = (x: number, y: number, a: number, l: number) =>
      `<path d="M0 0 C${l * 0.3} ${-l * 0.28} ${l * 0.75} ${-l * 0.22} ${l} 0 C${l * 0.75} ${l * 0.22} ${l * 0.3} ${l * 0.28} 0 0 Z M0 0 L${l} 0" transform="translate(${x} ${y}) rotate(${a})" fill="${g}" stroke="${CH}" stroke-width="1.1"/>`;
    s += leaf(900, 782, -150, 90) + leaf(880, 776, -40, 80) + leaf(780, 726, -160, 84) + leaf(760, 722, -30, 72) + leaf(660, 694, -170, 66) + leaf(650, 694, 10, 60);
    for (const [cx, cy] of [[836, 754], [846, 762], [828, 764], [720, 712], [730, 720]]) {
      s += `<circle cx="${cx}" cy="${cy}" r="7" fill="#7a2a24" stroke="${CH}" stroke-width=".9"/>`;
    }
    return s;
  },

  /* Kabini — drowned trees, tree line, coracle */
  kabini: (g) => {
    let s = "";
    // far tree line
    const r = rng(23);
    let canopy = "M0 640 ";
    for (let x = 0; x <= 1000; x += 20) canopy += `L${x} ${f(612 - r() * 34 - (x > 300 && x < 520 ? 18 : 0))} `;
    canopy += "L1000 660 L0 660 Z";
    s += `<path d="${canopy}" fill="${g}" stroke="${CH}" stroke-width="1" stroke-linejoin="round"/>`;
    // water reflections
    let water = "";
    for (let y = 676; y < 770; y += 8) {
      for (let x = 0; x < 1000; x += 60) {
        const w = 16 + r() * 30;
        water += `M${f(x + r() * 30)} ${y} h${f(w)} `;
      }
    }
    s += `<path d="${water}" stroke="${IV}" stroke-width=".8" opacity=".22"/>`;
    // drowned trees
    const tree = (x: number, h: number, flip: number) => {
      const b = 700;
      const top = b - h;
      return `<path d="M${x} ${b} L${x + 2 * flip} ${top + h * 0.45} L${x - 26 * flip} ${top + h * 0.18} M${x + 2 * flip} ${top + h * 0.45} L${x + 6 * flip} ${top} M${x + 4 * flip} ${top + h * 0.3} L${x + 34 * flip} ${top + h * 0.08} M${x + 20 * flip} ${top + h * 0.18} L${x + 40 * flip} ${top + h * 0.2}" stroke="${CH}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
        `<path d="M${x} ${b} L${x + 2 * flip} ${b + h * 0.35}" stroke="${CH}" stroke-width="1.2" opacity=".3" stroke-dasharray="4 5"/>`;
    };
    s += tree(300, 190, 1) + tree(410, 130, -1) + tree(700, 220, -1) + tree(780, 120, 1);
    // coracle
    s += `<ellipse cx="560" cy="738" rx="48" ry="12" fill="${g}" stroke="${CH}" stroke-width="1.5"/>`;
    s += `<path d="M520 734 Q560 750 600 734" stroke="${CH}" stroke-width=".8" opacity=".6" fill="none"/>`;
    s += `<circle cx="566" cy="704" r="7" fill="${g}" stroke="${CH}" stroke-width="1.3"/><path d="M566 711 V732 M566 718 L594 742" stroke="${CH}" stroke-width="1.4" stroke-linecap="round"/>`;
    return s;
  },

  /* Alappuzha — palms, kettuvallam, still water */
  alleppey: (g) => {
    let s = "";
    s += `<path d="M0 652 H1000" stroke="${CH}" stroke-width="1" opacity=".6"/>`;
    // far paddy line
    s += `<path d="M0 652 C200 640 400 646 600 640 C800 634 900 642 1000 638 L1000 652 Z" fill="${mix(g, "#ffffff", 0.05)}"/>`;
    // palms
    const palm = (x: number, lean: number, h: number) => {
      const top = 652 - h;
      const tx = x + lean;
      let p = `<path d="M${x} 652 C${x + lean * 0.2} ${652 - h * 0.4} ${x + lean * 0.7} ${652 - h * 0.75} ${tx} ${top}" stroke="${CH}" stroke-width="2.2" fill="none"/>`;
      for (const [dx, dy, cx, cy] of [[-90, 40, -50, -20], [-70, 70, -30, 10], [90, 46, 50, -16], [72, 76, 36, 16], [-20, -50, -14, -30], [30, -46, 16, -32], [-100, 4, -56, -26], [100, 10, 58, -20]]) {
        p += `<path d="M${tx} ${top} Q${tx + cx} ${top + cy} ${tx + dx} ${top + dy}" stroke="${CH}" stroke-width="1.4" fill="none"/>`;
      }
      return p;
    };
    s += palm(250, -40, 300) + palm(320, 30, 240) + palm(800, 50, 330) + palm(740, -20, 220);
    // kettuvallam
    s += `<path d="M330 700 C400 724 600 724 690 700 C700 696 712 690 720 680 C690 690 360 694 300 676 C310 690 318 696 330 700 Z" fill="${g}" stroke="${CH}" stroke-width="1.5"/>`;
    s += `<path d="M370 690 C380 640 640 640 650 690" fill="${g}" stroke="${CH}" stroke-width="1.5"/>`;
    let ribs = "";
    for (let x = 400; x <= 620; x += 22) ribs += `M${x} 690 Q${x + 2} 664 ${x + 4} 652 `;
    s += `<path d="${ribs}" stroke="${CH}" stroke-width=".7" opacity=".5" fill="none"/>`;
    // reflections
    const r = rng(31);
    let water = "";
    for (let y = 712; y < 770; y += 8) for (let x = 0; x < 1000; x += 70) water += `M${f(x + r() * 30)} ${y} h${f(14 + r() * 30)} `;
    s += `<path d="${water}" stroke="${IV}" stroke-width=".8" opacity=".22"/>`;
    return s;
  },

  /* Abstract — a route across the graticule; used where no place is named */
  route: () => {
    const pts: [number, number][] = [[250, 700], [330, 600], [470, 640], [560, 520], [690, 560], [760, 420]];
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      d += ` C${x0 + 40} ${y0 - 40} ${x1 - 40} ${y1 + 30} ${x1} ${y1}`;
    }
    let s = `<path d="${d}" stroke="${CH}" stroke-width="1.6" fill="none" stroke-dasharray="2 7" stroke-linecap="round"/>`;
    pts.forEach(([x, y], i) => {
      s += `<circle cx="${x}" cy="${y}" r="${i === pts.length - 1 ? 9 : 5}" fill="#0B0A08" stroke="${CH}" stroke-width="1.4"/>`;
    });
    s += `<circle cx="760" cy="420" r="22" fill="none" stroke="${CH}" stroke-width=".8" opacity=".5"/>`;
    return s;
  },
};

export const MOTIF_KEYS = Object.keys(MOTIFS);

/** Full scene as an SVG string. */
export function sceneSvg(input: SceneInput, opts: SceneOptions = {}): string {
  const { slug, accent, ground, motif } = input;
  const id = `s-${slug}${opts.idSuffix ? `-${opts.idSuffix}` : ""}`;
  const shift = opts.shift ?? 0;
  const scale = opts.scale ?? 1;
  const showMoon = opts.moon ?? true;
  const deep = mix(ground, "#000000", 0.45);
  const silhouette = mix(ground, "#000000", 0.25);
  const draw = MOTIFS[motif] ?? MOTIFS.route;
  const r = rng(slug.length * 97 + motif.length * 13);

  // contours: topographic hairlines across the lower half
  let contours = "";
  for (let i = 0; i < 9; i++) {
    const y = 600 + i * 34;
    const a = 10 + r() * 16;
    contours += `<path d="M-20 ${y} C200 ${f(y - a)} 380 ${f(y + a)} 560 ${f(y - a * 0.6)} C740 ${f(y - a * 1.2)} 880 ${f(
      y + a * 0.5
    )} 1020 ${f(y - a * 0.2)}" stroke="${IV}" stroke-width=".7" opacity="${f(0.05 + i * 0.012)}" fill="none"/>`;
  }

  // graticule: the Meridian, as a map grid
  let grid = "";
  for (let x = 100; x < 1000; x += 100) grid += `M${x} 0 V1000 `;
  for (let y = 100; y < 1000; y += 100) grid += `M0 ${y} H1000 `;

  const moonX = 500 + shift + 150;
  const moonY = 290;

  const tx = `translate(${500 + shift} 760) scale(${scale}) translate(-500 -760)`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${opts.crop ? `0 ${opts.crop[0]} 1000 ${opts.crop[1]}` : "0 0 1000 1000"}" preserveAspectRatio="xMidYMid ${
    opts.fit ?? "slice"
  }" role="img" aria-label="${opts.title ?? "Illustration"}" focusable="false">
<defs>
<linearGradient id="${id}-sky" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="${deep}"/><stop offset=".55" stop-color="${mix(accent, ground, 0.35)}"/><stop offset=".78" stop-color="${ground}"/><stop offset="1" stop-color="${deep}"/>
</linearGradient>
<radialGradient id="${id}-glow" cx="${moonX / 10}%" cy="${moonY / 10}%" r="45%">
<stop offset="0" stop-color="${CH}" stop-opacity=".28"/><stop offset=".4" stop-color="${CH}" stop-opacity=".06"/><stop offset="1" stop-color="${CH}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="${id}-vig" cx="50%" cy="48%" r="72%">
<stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/>
</radialGradient>
<filter id="${id}-grain" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${slug.length}" stitchTiles="stitch"/>
<feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  0 0 0 .55 0"/>
</filter>
</defs>
<rect width="1000" height="1000" fill="url(#${id}-sky)"/>
<rect width="1000" height="1000" fill="url(#${id}-glow)"/>
<path d="${grid}" stroke="${IV}" stroke-width=".6" opacity=".06"/>
${showMoon ? `<circle cx="${moonX}" cy="${moonY}" r="74" fill="${CH}" fill-opacity=".05" stroke="${CH}" stroke-width="1" stroke-opacity=".55"/><circle cx="${moonX}" cy="${moonY}" r="104" fill="none" stroke="${CH}" stroke-width=".6" stroke-opacity=".18"/>` : ""}
<rect x="0" y="760" width="1000" height="240" fill="${deep}"/>
${contours}
<path d="M0 760 H1000" stroke="${CH}" stroke-width="1" opacity=".5"/>
<g transform="${tx}">${draw(silhouette, accent)}</g>
<rect width="1000" height="1000" fill="url(#${id}-vig)"/>
<rect width="1000" height="1000" filter="url(#${id}-grain)" opacity=".16" style="mix-blend-mode:overlay"/>
</svg>`;
}

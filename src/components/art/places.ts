/**
 * One wide drawing per destination, for the top of a page that sells that place.
 *
 * Drawn on a 1440 × 520 board, anchored bottom right. Phones see only the right-hand
 * two thirds (x from about 505), so what names the place lives between 720 and 1420,
 * and anything left of 700 stays low, under the words.
 *
 * Each scene is four layers, back to front, so the page can raise them one after another.
 * House style: flat shapes, no outlines, brand colours only.
 */
export type PlaceLayers = [sky: string, back: string, middle: string, front: string];

const C = {
  crimson: "#c42746",
  coral: "#e55a73",
  rose: "#f7c9d1",
  gold: "#f3b94a",
  amber: "#e0a43a",
  honey: "#fbe6bd",
  paper: "#fffdf9",
  cream: "#f2e6d7",
  sand: "#e6cfae",
  forest: "#1f3a2e",
  green: "#2b5a43",
  sage: "#7fb08e",
  mist: "#a9cfc4",
  sea: "#8fc4cf",
  deep: "#5f9fae",
  ink: "#27262d",
  slate: "#56535e",
} as const;

const path = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
const line = (d: string, stroke: string, w: number, extra = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}"${r ? ` rx="${r}"` : ""} fill="${fill}"/>`;
const circle = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const at = (x: number, y: number, s: number, body: string) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const times = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join("");

const sun = (x: number, y: number, r = 62) => circle(x, y, r, C.gold);
const cloud = (x: number, y: number, s = 1) =>
  at(x, y, s, path("M28 78h96a26 26 0 0 0-6-50 36 36 0 0 0-68-6 28 28 0 0 0-22 56Z", C.paper));
/** Rolling land across the full board. */
const ground = (fill: string, y = 446) =>
  path(`M0 ${y + 14}C240 ${y - 26} 470 ${y + 4} 720 ${y + 10}S1210 ${y - 22} 1440 ${y + 2}V520H0Z`, fill);
/** Still water across the full board, with a few light lines. */
const water = (y: number, fill: string, ripple: string) =>
  rect(0, y, 1440, 520 - y, fill) +
  [
    [560, y + 26, 70], [742, y + 50, 96], [900, y + 22, 60], [1050, y + 58, 120], [1236, y + 30, 84], [1362, y + 56, 50],
    [90, y + 40, 90], [330, y + 58, 70],
  ].map(([x, ry, w]) => line(`M${x} ${ry}h${w}`, ripple, 5)).join("");

const windows = (x: number, y: number, cols: number, rows: number, dx: number, dy: number, fill: string, w = 12, h = 18) =>
  times(rows, (r) => times(cols, (c) => rect(x + c * dx, y + r * dy, w, h, fill, 3)));

const palm = (x: number, base: number, h: number, leaf: string, trunk: string) => {
  const top = base - h;
  const frond = (dx: number, dy: number, bend: number) =>
    path(`M${x + 8} ${top}Q${x + 8 + dx * 0.5} ${top - bend} ${x + 8 + dx} ${top + dy}Q${x + 8 + dx * 0.45} ${top - bend * 0.25} ${x + 8} ${top}Z`, leaf);
  return (
    line(`M${x} ${base}Q${x - 4} ${base - h * 0.5} ${x + 8} ${top}`, trunk, 10) +
    frond(-h * 0.46, h * 0.2, h * 0.3) + frond(h * 0.46, h * 0.2, h * 0.3) +
    frond(-h * 0.36, h * 0.42, h * 0.12) + frond(h * 0.36, h * 0.42, h * 0.12) +
    frond(-h * 0.3, -h * 0.12, h * 0.36) + frond(h * 0.3, -h * 0.12, h * 0.36)
  );
};

const tree = (x: number, base: number, r: number, leaf: string, trunk: string = C.forest) =>
  line(`M${x} ${base}V${base - r * 1.6}`, trunk, r * 0.16) + `<ellipse cx="${x}" cy="${base - r * 1.7}" rx="${r}" ry="${r * 0.86}" fill="${leaf}"/>`;

/* ── Singapore ─────────────────────────────────────────────── */
const supertree = (x: number, base: number, h: number, w: number, stem: string, crown: string) => {
  const ribs = times(7, (i) => {
    const t = (i - 3) / 3;
    return line(`M${x} ${base - h * 0.62}C${x + t * 4} ${base - h * 0.84} ${x + t * w * 0.32} ${base - h * 0.95} ${x + t * w * 0.5} ${base - h}`, stem, +(w * 0.045).toFixed(1));
  });
  return (
    path(`M${x - w * 0.09} ${base}C${x - w * 0.05} ${base - h * 0.4} ${x - w * 0.05} ${base - h * 0.6} ${x - w * 0.12} ${base - h * 0.74}H${x + w * 0.12}C${x + w * 0.05} ${base - h * 0.6} ${x + w * 0.05} ${base - h * 0.4} ${x + w * 0.09} ${base}Z`, stem) +
    ribs +
    path(`M${x - w * 0.54} ${base - h}C${x - w * 0.3} ${base - h * 1.13} ${x + w * 0.3} ${base - h * 1.13} ${x + w * 0.54} ${base - h}C${x + w * 0.3} ${base - h * 0.955} ${x - w * 0.3} ${base - h * 0.955} ${x - w * 0.54} ${base - h}Z`, crown)
  );
};
const singapore: PlaceLayers = [
  sun(862, 176) + cloud(1006, 24, 1.05) + cloud(1290, 60, 0.8),
  rect(1092, 268, 92, 252, C.coral) + path("M1330 520V214a40 40 0 0 1 80 0V520Z", C.coral) +
    path("M1160 520V172l84-46V520Z", C.crimson) + rect(1256, 292, 74, 228, C.crimson) + windows(1182, 200, 2, 4, 32, 46, C.rose, 16, 24),
  supertree(810, 470, 200, 190, C.green, C.sage) + supertree(590, 470, 130, 130, C.green, C.sage),
  supertree(1000, 470, 286, 252, C.forest, C.green) + ground(C.forest),
];

/* ── Dubai ─────────────────────────────────────────────────── */
const dubai: PlaceLayers = [
  sun(1310, 120, 58) + cloud(800, 60, 1),
  path("M1010 520V250l24-20V150l20-16V60l8-44 8 44v74l20 16v80l24 20V520Z", C.crimson) +
    rect(1130, 260, 78, 260, C.coral) + path("M1216 520V214l72-34V520Z", C.coral) + rect(1296, 300, 66, 220, C.crimson) +
    path("M900 520V286q42-44 84 0V520Z", C.coral) + rect(816, 340, 70, 180, C.crimson) + windows(1146, 290, 2, 3, 28, 42, C.rose, 14, 22) + windows(916, 316, 2, 3, 30, 38, C.rose, 14, 20),
  palm(770, 440, 150, C.green, C.forest) + palm(1400, 430, 180, C.green, C.forest) + palm(1335, 440, 110, C.sage, C.green) +
    path("M0 470C260 420 460 440 600 456S880 372 1010 384S1240 440 1440 414V520H0Z", C.gold),
  path("M600 470C760 424 900 384 1010 384C1000 420 960 440 990 470S1080 506 1120 520H520C530 496 556 482 600 470Z", C.amber) +
    path("M0 494C300 462 620 500 860 484S1260 446 1440 462V520H0Z", C.honey),
];

/* ── Limestone and boats ───────────────────────────────────── */
const karst = (x: number, base: number, w: number, h: number, fill: string, shade: string) =>
  path(`M${x} ${base}C${x + w * 0.02} ${base - h * 0.5} ${x + w * 0.1} ${base - h * 0.96} ${x + w * 0.36} ${base - h}C${x + w * 0.62} ${base - h * 1.02} ${x + w * 0.72} ${base - h * 0.74} ${x + w * 0.84} ${base - h * 0.6}C${x + w * 0.96} ${base - h * 0.44} ${x + w * 0.98} ${base - h * 0.2} ${x + w} ${base}Z`, fill) +
  path(`M${x + w * 0.52} ${base}C${x + w * 0.44} ${base - h * 0.4} ${x + w * 0.62} ${base - h * 0.6} ${x + w * 0.52} ${base - h * 0.95}C${x + w * 0.68} ${base - h * 0.88} ${x + w * 0.74} ${base - h * 0.72} ${x + w * 0.84} ${base - h * 0.6}C${x + w * 0.96} ${base - h * 0.44} ${x + w * 0.98} ${base - h * 0.2} ${x + w} ${base}Z`, shade);

const thailand: PlaceLayers = [
  sun(1000, 150, 60) + cloud(800, 40, 1.05) + cloud(1290, 40, 0.8),
  karst(560, 420, 150, 120, C.mist, C.sage) + karst(1090, 420, 150, 180, C.mist, C.sage),
  karst(720, 420, 220, 290, C.sage, C.green) + karst(1210, 420, 250, 350, C.green, C.forest) + water(418, C.sea, C.paper),
  path("M906 436C980 470 1130 470 1218 428L1264 362C1244 440 1210 486 1160 490H980C940 488 914 466 906 436Z", C.crimson) +
    line("M1238 400q22 6 34-6", C.gold, 9) + line("M1236 414q-2 22 8 40M1246 412q8 18 4 38", C.gold, 6) + line("M1241 413q2 18 4 32", C.honey, 6) +
    line("M980 452V384M1112 456V384", C.ink, 7) + path("M958 388q88-32 176 0Z", C.honey) +
    line("M930 442L872 470", C.ink, 7),
];

const vietnam: PlaceLayers = [
  sun(1180, 170, 74) + cloud(800, 60, 1) + cloud(1300, 56, 0.7),
  karst(700, 424, 210, 210, C.mist, C.sage) + karst(1070, 424, 170, 130, C.mist, C.sage) + karst(540, 424, 130, 90, C.mist, C.sage),
  karst(1260, 424, 240, 300, C.green, C.forest) + karst(820, 424, 120, 130, C.sage, C.green) + water(420, C.sea, C.paper),
  line("M1010 440V214M1106 440V250M930 440V276", C.ink, 7) +
    path("M1002 222C958 260 944 330 950 408H1002Z", C.crimson) + path("M1018 222C1076 256 1094 330 1086 408H1018Z", C.crimson) +
    path("M1112 262C1152 290 1164 344 1158 408H1112Z", C.coral) + path("M924 288C896 312 884 356 888 408H924Z", C.coral) +
    line("M957 330h45M962 290h38M1018 290h60M1018 330h70M1018 370h70M952 370h50", C.rose, 4) +
    path("M860 426H1194L1168 478C1160 490 1150 494 1136 494H920C904 494 894 488 886 476Z", "#7a3f4d") + rect(1120, 406, 60, 22, C.honey, 4),
];

/* ── Malaysia ──────────────────────────────────────────────── */
const tower = (x: number, top: number) =>
  path(`M${x - 34} 520V${top + 120}l8-10V${top + 60}l10-10V${top + 20}l16-28 16 28v30l10 10v50l8 10V520Z`, C.paper) +
  line(`M${x} ${top - 8}v-46`, C.paper, 6) + times(6, (i) => rect(x - 24, top + 138 + i * 34, 48, 9, C.sea, 4));
const malaysia: PlaceLayers = [
  sun(1342, 130, 56) + cloud(800, 60, 1.05),
  tower(1060, 110) + tower(1168, 110) + `<ellipse cx="780" cy="420" rx="190" ry="120" fill="${C.sage}"/><ellipse cx="1360" cy="410" rx="180" ry="130" fill="${C.sage}"/>`,
  [[610, 470, 66], [736, 470, 92], [1262, 470, 90], [1404, 470, 112]].map(([x, b, r]) => tree(x, b, r, C.green)).join("") +
    line("M760 330Q1000 452 1300 322", C.honey, 6) + line("M760 296Q1000 416 1300 288", C.honey, 4) +
    times(12, (i) => { const t = (i + 1) / 13; const x = 760 + t * 540; const y = 330 * (1 - t) ** 2 + 2 * 452 * t * (1 - t) + 322 * t * t; return line(`M${x.toFixed(0)} ${y.toFixed(0)}v-35`, C.honey, 4); }),
  [[840, 500, 52], [950, 520, 62], [1080, 522, 70], [1200, 510, 56], [1330, 520, 70]].map(([x, b, r]) => tree(x, b, r, C.forest)).join("") + ground(C.forest, 462),
];

/* ── Jaisalmer: the living fort on its hill ────────────────── */
const bastion = (x: number, y: number, w: number, h: number, fill: string, shade: string) =>
  path(`M${x} ${y + h}L${x + w * 0.08} ${y + 14}H${x + w * 0.92}L${x + w} ${y + h}Z`, fill) +
  path(`M${x + w * 0.62} ${y + h}L${x + w * 0.6} ${y + 14}H${x + w * 0.92}L${x + w} ${y + h}Z`, shade) +
  times(4, (i) => rect(x + w * 0.05 + i * w * 0.235, y, w * 0.16, 22, fill, 5)) + rect(x + w * 0.36, y + h * 0.4, 9, 24, shade, 4);
const chhatri = (x: number, y: number, s: number, fill: string, dark: string) =>
  at(x, y, s, path("M-34 0C-34-30-14-44 0-54C14-44 34-30 34 0Z", fill) + line("M0-54v-14", fill, 5) + rect(-40, 0, 80, 8, dark, 3) + rect(-32, 8, 9, 34, fill) + rect(-5, 8, 9, 34, fill) + rect(23, 8, 9, 34, fill) + rect(-40, 42, 80, 8, dark, 3));
const jaisalmer: PlaceLayers = [
  sun(838, 150, 66) + cloud(1290, 44, 0.85),
  rect(960, 196, 330, 150, C.amber) + chhatri(1030, 146, 1, C.gold, C.amber) + chhatri(1130, 120, 1.35, C.gold, C.amber) + chhatri(1238, 146, 1, C.gold, C.amber) +
    windows(986, 224, 7, 1, 42, 0, "#7a3f4d", 14, 26),
  path("M660 520C760 420 840 380 920 372H1340C1400 380 1430 400 1440 414V520Z", C.sand) +
    [880, 1000, 1240, 1350].map((x) => bastion(x, 258, 104, 138, C.gold, C.amber)).join("") + rect(1104, 280, 136, 116, C.gold) +
    path("M1140 396V330a32 32 0 0 1 64 0V396Z", "#7a3f4d"),
  path("M0 480C220 430 420 450 640 466S1040 430 1440 452V520H0Z", C.honey) + path("M560 463C760 452 940 474 1080 492S1320 510 1440 512V520H0V496C200 470 400 470 560 463Z", C.cream),
];

/* ── Udaipur: a white house on the lake ────────────────────── */
const arch = (x: number, y: number, w: number, h: number, fill: string) =>
  path(`M${x} ${y + h}V${y + w * 0.6}Q${x + w * 0.1} ${y + w * 0.16} ${x + w / 2} ${y}Q${x + w * 0.9} ${y + w * 0.16} ${x + w} ${y + w * 0.6}V${y + h}Z`, fill);
const udaipur: PlaceLayers = [
  sun(1280, 140, 60) + cloud(800, 50, 1.05),
  path("M440 430C560 330 660 300 760 330C860 230 960 210 1060 280C1160 210 1300 200 1440 290V430Z", C.mist) + path("M640 430C760 350 860 330 960 370C1080 300 1240 310 1440 370V430Z", C.sage),
  rect(850, 318, 500, 112, C.paper) + rect(960, 250, 270, 80, C.paper) + chhatri(900, 268, 1, C.paper, C.rose) + chhatri(1300, 268, 1, C.paper, C.rose) +
    chhatri(1010, 200, 1, C.paper, C.rose) + chhatri(1180, 200, 1, C.paper, C.rose) + chhatri(1095, 176, 1.5, C.coral, C.rose) +
    times(9, (i) => arch(870 + i * 52, 346, 32, 62, C.rose)) + times(5, (i) => arch(984 + i * 48, 268, 26, 44, C.rose)) + tree(836, 428, 34, C.green) + tree(1370, 428, 40, C.green),
  water(424, C.sea, C.paper) + rect(820, 418, 580, 12, C.cream, 6) +
    path("M620 452H790L768 482H648Z", C.crimson) + line("M652 452V408M760 452V408", C.ink, 6) + path("M636 410q70-34 140 0Z", C.honey),
];

/* ── Varanasi: steps down to the river ─────────────────────── */
const shikhara = (x: number, base: number, w: number, h: number, fill: string, dark: string) =>
  path(`M${x - w / 2} ${base}C${x - w * 0.5} ${base - h * 0.5} ${x - w * 0.22} ${base - h * 0.86} ${x - w * 0.1} ${base - h}H${x + w * 0.1}C${x + w * 0.22} ${base - h * 0.86} ${x + w * 0.5} ${base - h * 0.5} ${x + w / 2} ${base}Z`, fill) +
  line(`M${x - w * 0.16} ${base}C${x - w * 0.16} ${base - h * 0.5} ${x - w * 0.08} ${base - h * 0.8} ${x - w * 0.04} ${base - h * 0.94}M${x + w * 0.16} ${base}C${x + w * 0.16} ${base - h * 0.5} ${x + w * 0.08} ${base - h * 0.8} ${x + w * 0.04} ${base - h * 0.94}`, dark, 5) +
  `<ellipse cx="${x}" cy="${base - h}" rx="${w * 0.16}" ry="8" fill="${dark}"/>` + line(`M${x} ${base - h - 6}v-26`, dark, 5) + path(`M${x + 2} ${base - h - 34}l30 9-30 11Z`, C.gold);
const lamp = (x: number, y: number) => path(`M${x - 18} ${y}h36q-4 14-18 14t-18-14Z`, C.amber) + path(`M${x} ${y - 24}q12 13 0 22q-12-9 0-22Z`, C.gold);
const varanasi: PlaceLayers = [
  sun(990, 130, 64) + cloud(780, 50, 0.9) + cloud(1290, 30, 0.75),
  rect(742, 250, 120, 150, C.rose) + rect(1244, 210, 130, 190, C.rose) + rect(1374, 260, 66, 140, C.honey) + rect(640, 310, 100, 90, C.honey) +
    windows(762, 274, 3, 2, 34, 44, C.coral, 16, 24) + windows(1264, 236, 3, 3, 38, 44, C.coral, 18, 26) + windows(658, 330, 2, 1, 40, 0, C.coral, 16, 24),
  shikhara(1130, 330, 116, 236, C.crimson, C.rose) + shikhara(1212, 336, 80, 140, C.coral, C.rose) + shikhara(1044, 336, 86, 156, C.coral, C.rose) + rect(980, 326, 280, 70, C.honey) +
    times(5, (i) => arch(996 + i * 52, 342, 34, 54, C.crimson)) +
    times(5, (i) => rect(600 - i * 22, 384 + i * 13, 900, 14, i % 2 ? C.sand : C.cream)),
  water(446, C.sea, C.paper) + path("M760 452C830 480 1000 480 1078 446C1066 490 1030 504 990 504H846C806 502 772 486 760 452Z", "#7a3f4d") +
    lamp(860, 442) + lamp(940, 446) + lamp(1200, 474) + lamp(1306, 456) + lamp(620, 470),
];

/* ── Kutch: white salt and round mud houses ────────────────── */
const bhunga = (x: number, base: number, s: number, wall: string, band: string) =>
  at(x, base, s, path("M-84 0V-112H84V0Q0 12-84 0Z", wall) + path("M-84-46Q0-34 84-46V-20Q0-8-84-20Z", band) +
    times(8, (i) => circle(-73.5 + i * 21, -33 + (1 - ((i - 3.5) / 3.5) ** 2) * 11, 5, C.paper)) +
    path("M-24 5V-52a24 24 0 0 1 48 0V5Q0 7-24 5Z", C.ink) + circle(-54, -76, 12, C.paper) + circle(54, -76, 12, C.paper) + circle(-54, -76, 5, band) + circle(54, -76, 5, band) +
    path("M-108-96C-84-140-46-190-8-214Q0-220 8-214C46-190 84-140 108-96Q0-76-108-96Z", C.amber) +
    line("M-4-206C-30-176-54-138-72-98M4-206C30-176 54-138 72-98M0-206V-90M-2-206C-14-170-26-130-34-92M2-206C14-170 26-130 34-92", C.gold, 5));
const kutch: PlaceLayers = [
  sun(1130, 170, 92) + cloud(810, 50, 1),
  path("M480 420C700 396 940 402 1100 408S1330 396 1440 402V520H480Z", C.rose) + path("M0 436C300 414 700 420 1440 416V520H0Z", C.paper),
  bhunga(1010, 432, 0.92, C.coral, C.crimson) + bhunga(1290, 440, 1.2, C.crimson, C.coral) + bhunga(800, 428, 0.6, C.crimson, C.coral),
  path("M0 452C300 430 760 446 1440 434V520H0Z", "#f6e7d6") +
    line("M640 470l70-14 60 20 84-18 74 24 96-26 90 22 110-24 96 20 90-16M770 476l-24 44M928 482l20 38M1114 478l-20 42M1320 474l24 46", C.paper, 6),
];

/* ── Meghalaya: the living root bridge ─────────────────────── */
const meghalaya: PlaceLayers = [
  cloud(790, 60, 1.2) + cloud(1010, 30, 0.9) + cloud(1290, 30, 0.9),
  path("M430 470C560 400 700 262 820 270C940 180 1080 160 1180 230C1280 170 1380 180 1440 210V520H430Z", C.mist) + path("M620 520C680 380 780 330 900 350C1000 300 1180 290 1440 330V520Z", C.sage) +
    path("M1066 520V262q24-14 48 0V520Z", C.paper) + line("M1082 280V500M1100 290V500", C.sea, 5),
  path("M600 520C660 430 760 380 880 392C900 430 890 480 900 520Z", C.green) + path("M1440 520V360C1360 340 1300 366 1276 400C1262 440 1270 480 1262 520Z", C.green) +
    tree(706, 440, 74, C.forest) + tree(1392, 400, 100, C.forest) + `<ellipse cx="830" cy="300" rx="110" ry="84" fill="${C.forest}"/>` + line("M838 400C846 360 836 330 832 300", C.forest, 26),
  path("M880 500H1290C1250 480 1180 470 1090 470S920 482 880 500Z", C.sea) +
    line("M826 392C930 344 1190 340 1352 388", "#7a4a3a", 18) + line("M812 410C930 372 1010 336 1110 352S1290 392 1370 376M840 378C960 372 1060 372 1180 350S1310 366 1376 404", "#8f5a46", 8) + line("M826 330C930 296 1200 292 1366 318", "#7a4a3a", 9) +
    times(11, (i) => { const t = i / 10; const x = 858 + t * 470; const y = 376 - Math.sin(t * Math.PI) * 24; return line(`M${x.toFixed(0)} ${y.toFixed(0)}C${(x + 8).toFixed(0)} ${(y - 24).toFixed(0)} ${(x - 8).toFixed(0)} ${(y - 44).toFixed(0)} ${(x + 4).toFixed(0)} ${(y - 62 + Math.sin(t * Math.PI) * 6).toFixed(0)}`, "#7a4a3a", 5); }) +
    line("M880 384C900 420 888 460 896 500M850 388C850 430 836 470 840 510M1300 376C1284 420 1296 460 1286 500M1330 384C1334 430 1326 470 1332 510", "#7a4a3a", 10) + ground(C.forest, 470),
];

/* ── Spiti: monastery under the snow ───────────────────────── */
const peak = (x: number, y: number, w: number, base: number, fill: string, snow = C.paper as string) =>
  path(`M${x - w} ${base}L${x} ${y}L${x + w} ${base}Z`, fill) +
  path(`M${x} ${y}L${x + w * 0.3} ${y + (base - y) * 0.3}L${x + w * 0.14} ${y + (base - y) * 0.26}L${x + w * 0.04} ${y + (base - y) * 0.38}L${x - w * 0.1} ${y + (base - y) * 0.27}L${x - w * 0.27} ${y + (base - y) * 0.27}Z`, snow);
const block = (x: number, y: number, w: number, h: number) =>
  rect(x, y, w, h, C.paper) + rect(x - 4, y, w + 8, 13, C.crimson, 3) + times(Math.max(1, Math.floor(w / 34)), (i) => rect(x + 14 + i * 32, y + 28, 13, 19, C.ink, 2));
const flags = (d: [number, number, number, number, number], n: number) => {
  const [x1, y1, x2, y2, sag] = d;
  const cs = [C.crimson, C.gold, C.green, C.paper, C.coral];
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + sag;
  return line(`M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`, C.ink, 3) + times(n, (i) => {
    const t = (i + 0.5) / n;
    const x = (1 - t) ** 2 * x1 + 2 * t * (1 - t) * cx + t * t * x2, y = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * cy + t * t * y2;
    return rect(+(x - 10).toFixed(1), +y.toFixed(1), 20, 22, cs[i % 5], 2);
  });
};
const spiti: PlaceLayers = [
  sun(810, 130, 52) + cloud(1320, 30, 0.7),
  peak(1290, 70, 330, 460, C.deep) + peak(980, 110, 330, 460, C.sea, C.paper) + peak(700, 260, 220, 460, C.sea),
  path("M760 520C840 430 940 400 1020 390L1090 330H1230L1300 392C1360 410 1410 440 1440 470V520Z", C.sand) + path("M1160 330H1230L1300 392C1360 410 1410 440 1440 470V520H1200C1230 450 1200 390 1160 330Z", "#d5b78f") +
    block(1040, 338, 84, 70) + block(1110, 290, 104, 80) + block(1204, 326, 90, 84) + block(1130, 232, 66, 62) + block(1150, 364, 74, 60) + block(1284, 382, 70, 60) + block(976, 388, 74, 56) + block(1070, 404, 80, 52) +
    path("M1140 232l23-26 23 26Z", C.gold),
  flags([1163, 208, 800, 410, 60], 13) + line("M800 470V400", C.ink, 7) + path("M0 486C260 440 480 456 720 466S1200 440 1440 462V520H0Z", "#c9a57a") + path("M0 502C300 474 700 500 1440 484V520H0Z", C.sand),
];

export const PLACES: Record<string, PlaceLayers> = {
  singapore, dubai, thailand, vietnam, malaysia, jaisalmer, udaipur, varanasi, kutch, meghalaya, spiti,
};

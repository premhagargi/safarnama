"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { gsap } from "@/lib/gsap";
import { ApiError, api } from "@/lib/client-api";
import { useSession } from "@/lib/scout-session";
import { ORIGINS } from "@/data/origins";
import { Icon } from "@/components/ui/Icon";
import { toast } from "sonner";
import { DURATION, EASE, STAGGER } from "@/lib/motion";

export interface TrailPlace {
  slug: string;
  city: string;
  number: string;
  region: string;
  /** A small, already-optimised photograph. */
  img: string | null;
}

/* ─────────────────────────────────────────────────────────────
   The quiz. These are the programme's real rules (master plan §5A),
   asked as questions, so the onboarding *is* the briefing.
   ───────────────────────────────────────────────────────────── */
const QUIZ = [
  {
    q: "A friend books through your link, then cancels a week later. Your points?",
    options: ["You keep them, you did the work", "They're reversed", "They're halved"],
    answer: 1,
    why: "Points come from real, paid seats. A cancelled or refunded booking takes all of its points back.",
  },
  {
    q: "A friend would rather hand you cash and have you “book it for them”. Okay?",
    options: ["Fine, it's a friend", "Never. Everyone pays One X Destiny on the website", "Only for small trips"],
    answer: 1,
    why: "No money ever passes through a Scout. Every booking is paid on the site, which is exactly what keeps you safe.",
  },
  {
    q: "What actually earns you points?",
    options: ["Link clicks", "People who leave their details", "Paid seats, and more once they've travelled"],
    answer: 2,
    why: "Clicks, leads and messages score nothing. Only real seats do, and a seat counts for more when the traveller completes the trip.",
  },
  {
    q: "What do Scouts earn at the top?",
    options: ["Cash", "Travel, and a certificate anyone can verify", "A discount code"],
    answer: 1,
    why: "Rewards are travel, not cash: enough travelled seats earn a free trip, and each season ends with a verifiable certificate.",
  },
];

const VOICES = [
  ["storyteller", "The Storyteller", "You make people see it. A moment, a smell, a sky. They book because they can already picture it."],
  ["planner", "The Planner", "You answer the logistical question before it's asked. People trust you with the details."],
  ["hype", "The Hype-person", "Your energy is contagious. If you're going, half your hostel is going."],
  ["quiet", "The Quiet Recommender", "You say one thing, once, and people remember it. Low volume, high trust."],
] as const;

const CHANNELS = ["WhatsApp groups", "Instagram", "College clubs", "Friends & family", "YouTube", "LinkedIn", "Notice boards"];
const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "Postgraduate", "Recently graduated"];

const PLEDGES = [
  "I will never take money from anyone. Every booking is paid on the One X Destiny website.",
  "I will only say true things about trips: no invented scarcity, no fake discounts.",
  "I will respect people's privacy and never share anyone's details.",
];

const STAGES = [
  { id: "checkin", label: "Check in", no: "01" },
  { id: "trail", label: "Choose a trail", no: "02" },
  { id: "voice", label: "Find your voice", no: "03" },
  { id: "rules", label: "Know the rules", no: "04" },
  { id: "pledge", label: "Take the pledge", no: "05" },
] as const;

type StageId = (typeof STAGES)[number]["id"] | "done";

interface Answers {
  alias: string;
  city: string;
  college: string;
  year: string;
  instagram: string;
  trails: string[];
  voice: string;
  channels: string[];
  quizFirstTry: boolean[];
  pledgedAs: string;
}

const XP_STAGE = 100;
const XP_QUIZ = 25;
const LEVELS = ["Wanderer", "Trailhead", "Pathfinder", "Navigator", "Scout"];

export function ScoutTrail({ places }: { places: TrailPlace[] }) {
  const router = useRouter();
  const { me, refresh } = useSession();
  const [stage, setStage] = useState<StageId>("checkin");
  const [a, setA] = useState<Answers>({
    alias: "", city: "", college: "", year: "", instagram: "",
    trails: [], voice: "", channels: [], quizFirstTry: [], pledgedAs: "",
  });
  const [quizAt, setQuizAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [pledges, setPledges] = useState<boolean[]>(PLEDGES.map(() => false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pops, setPops] = useState<{ id: number; text: string }[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const popId = useRef(0);

  /** A small "+100 XP" that floats up off the bar. */
  const pop = (text: string) => {
    const id = ++popId.current;
    setPops((p) => [...p, { id, text }]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1600);
  };

  const stageIndex = stage === "done" ? STAGES.length : STAGES.findIndex((s) => s.id === stage);
  const quizXp = a.quizFirstTry.filter(Boolean).length * XP_QUIZ;
  const xp = Math.min(stageIndex, STAGES.length) * XP_STAGE + quizXp;
  const maxXp = STAGES.length * XP_STAGE + QUIZ.length * XP_QUIZ;
  const level = LEVELS[Math.min(LEVELS.length - 1, Math.floor((xp / maxXp) * LEVELS.length))];

  // Guard: only signed-in Scouts who haven't finished yet belong here.
  useEffect(() => {
    if (me === null) router.replace("/scouts/enter/?next=trail");
    else if (me?.scout?.onboardedAt && stage !== "done") router.replace("/scouts/home/");
  }, [me, router, stage]);

  // Each stage enters with a little life.
  useEffect(() => {
    if (!root.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(root.current.querySelectorAll("[data-in]"), { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: DURATION.slow, stagger: STAGGER.items, ease: EASE.emphasis });
  }, [stage, quizAt]);

  // The finale: stamps thud onto the passport, one after another, with ink and a little shake.
  useEffect(() => {
    if (stage !== "done" || !root.current) return;
    const host = root.current.querySelector<HTMLElement>("[data-passport]");
    const stamps = root.current.querySelectorAll<HTMLElement>("[data-stamp]");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !host) {
      gsap.set(stamps, { opacity: 1, scale: 1 });
      gsap.set("[data-done-in]", { opacity: 1 });
      return;
    }
    const tl = gsap.timeline({ delay: 0.5 });
    stamps.forEach((el, i) => {
      const color = i % 2 ? "#C7A86B" : "#b4583a";
      tl.fromTo(el, { scale: 2.8, opacity: 0, rotate: () => gsap.utils.random(-35, 35) }, { scale: 1, opacity: 1, rotate: [-8, 5, -4, 7, -6][i % 5], duration: 0.38, ease: "power4.in" })
        .add(() => {
          const hr = host.getBoundingClientRect();
          const r = el.getBoundingClientRect();
          burst(host, r.left - hr.left + r.width / 2, r.top - hr.top + r.height / 2, color);
        })
        .fromTo(root.current, { x: -4, y: 2 }, { x: 0, y: 0, duration: DURATION.base, ease: EASE.standard }, "<")
        .to({}, { duration: 0.22 });
    });
    tl.fromTo("[data-done-in]", { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: DURATION.scene, stagger: STAGGER.items, ease: EASE.emphasis });
    return () => { tl.kill(); };
  }, [stage]);

  const set = <K extends keyof Answers>(k: K, v: Answers[K]) => setA((p) => ({ ...p, [k]: v }));
  const toggle = (k: "trails" | "channels", v: string, max: number) =>
    setA((p) => {
      const has = p[k].includes(v);
      const next = has ? p[k].filter((x) => x !== v) : p[k].length >= max ? [...p[k].slice(1), v] : [...p[k], v];
      return { ...p, [k]: next };
    });

  const next = () => {
    pop(`+${XP_STAGE} XP`);
    setStage((s) => (s === "done" ? s : STAGES[Math.min(STAGES.length, STAGES.findIndex((x) => x.id === s) + 1)]?.id ?? "done"));
  };

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      await api("/api/scouts/onboard", {
        body: {
          answers: {
            alias: a.alias.trim(),
            homeCity: a.city,
            college: a.college.trim(),
            year: a.year,
            instagram: a.instagram.trim() || null,
            trails: a.trails,
            voice: a.voice,
            channels: a.channels,
            quiz: { total: QUIZ.length, firstTryCorrect: a.quizFirstTry.filter(Boolean).length },
            pledge: { signedAs: a.pledgedAs.trim(), items: PLEDGES.length, at: new Date().toISOString() },
            xp,
            version: 1,
          },
        },
      });
      await refresh();
      setStage("done");
      toast.success("Passport stamped", { description: "Onboarding complete. Welcome to the Scouts." });
    } catch (e) {
      // Already onboarded elsewhere: that's still a success for the Scout.
      if (e instanceof ApiError && e.code === "ALREADY_ONBOARDED") {
        await refresh();
        setStage("done");
        toast.success("Welcome back", { description: "Your Scout passport is active." });
      } else {
        const msg = e instanceof ApiError ? e.message : "Something went wrong. Please try again.";
        setError(msg);
        toast.error("Onboarding failed", { description: msg });
      }
    } finally {
      setBusy(false);
    }
  }

  const canNext = useMemo(() => {
    switch (stage) {
      case "checkin": return a.alias.trim().length >= 2 && !!a.city && a.college.trim().length >= 2 && !!a.year;
      case "trail": return a.trails.length >= 1;
      case "voice": return !!a.voice && a.channels.length >= 1;
      case "rules": return a.quizFirstTry.length === QUIZ.length && picked === null;
      case "pledge": return pledges.every(Boolean) && a.pledgedAs.trim().length >= 2;
      default: return false;
    }
  }, [stage, a, pledges, picked]);

  if (me === undefined) return <Shell><p className="t-meta text-ivory-muted" role="status">Finding your passport…</p></Shell>;
  if (me && me.role !== "SCOUT") {
    return (
      <Shell>
        <h1 className="t-display-m">This trail is for <em className="font-normal italic text-champagne">Scouts.</em></h1>
        <p className="text-ivory/85">You&rsquo;re signed in as {me.role.toLowerCase().replace("_", " ")}, which has no Scout passport to stamp.</p>
        <Link href="/admin/" className="btn btn-primary-night justify-self-start">Go to the admin</Link>
      </Shell>
    );
  }

  const q = QUIZ[quizAt];

  return (
    <div ref={root} className="surface-night min-h-[calc(100svh-76px)]">
      {/* XP bar */}
      <div className="border-b border-night-line">
        <div className="wrap flex items-center gap-5 py-4">
          <span className="t-meta text-champagne">{level}</span>
          <span className="relative block h-1.5 flex-1 bg-night-line" role="progressbar" aria-valuemin={0} aria-valuemax={maxXp} aria-valuenow={xp} aria-label="Experience points">
            <span className="absolute inset-y-0 left-0 block bg-champagne transition-[width] duration-slow ease-emphasis" style={{ width: `${(xp / maxXp) * 100}%` }} />
          </span>
          <span className="relative tnum t-meta w-20 text-right text-ivory">
            {xp} XP
            {pops.map((p) => (
              <span key={p.id} className="xp-pop pointer-events-none absolute right-0 top-full mt-1 whitespace-nowrap text-champagne">{p.text}</span>
            ))}
          </span>
        </div>
      </div>

      <div className="wrap grid gap-12 py-12 lg:grid-cols-[260px_1fr] lg:gap-20 lg:py-20">
        {/* The passport so far */}
        <aside aria-label="Your passport" className="hidden content-start gap-6 lg:grid">
          <p className="t-meta text-ivory-muted">Scout Passport</p>
          <ol className="grid gap-5">
            {STAGES.map((s, i) => {
              const done = i < stageIndex || stage === "done";
              const here = i === stageIndex && stage !== "done";
              return (
                <li key={s.id} className="flex items-center gap-4">
                  <span className={`stamp w-12 flex-none text-[0.625rem] font-[family-name:var(--font-mono)] ${done ? "stamp--on" : here ? "!border-champagne !text-champagne" : "!border-night-line !text-night-line"}`} style={{ ["--r" as string]: `${[-8, 5, -4, 7, -6][i]}deg` }}>
                    {done ? <Icon name="check" size={16} /> : s.no}
                  </span>
                  <span className={`text-[0.9375rem] ${here ? "text-ivory" : done ? "text-ivory/70" : "text-ivory-muted"}`}>{s.label}</span>
                </li>
              );
            })}
          </ol>

          {/* The passport fills in as you answer */}
          <div className="grid gap-3 rounded-3xl border border-night-line bg-night-800 p-4 [transform:rotate(-1.2deg)]" aria-label="Passport preview">
            <p className="t-meta text-champagne">Data page</p>
            <p className="font-[family-name:var(--font-display)] text-[1.6rem] font-extralight leading-none">{a.alias.trim() || <span className="text-ivory-muted">Your alias</span>}</p>
            <dl className="grid gap-1.5 text-[0.8125rem] text-ivory-muted">
              <div className="flex justify-between gap-3"><dt>Home</dt><dd className="text-ivory">{a.city || "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt>College</dt><dd className="truncate text-right text-ivory">{a.college.trim() || "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt>Voice</dt><dd className="text-ivory">{VOICES.find((v) => v[0] === a.voice)?.[1].replace("The ", "") ?? "—"}</dd></div>
            </dl>
            <div className="flex flex-wrap gap-1.5">
              {a.trails.map((t) => <span key={t} className="t-meta border border-champagne px-2 py-0.5 text-champagne">{places.find((p) => p.slug === t)?.number}</span>)}
            </div>
          </div>
        </aside>

        <div className="grid content-start gap-8" aria-live="polite">
          {stage === "checkin" && (
            <>
              <Head no="01" kicker="Check in" title={<>First, a name <em className="font-normal italic text-champagne">for the trail.</em></>} line="Pick an alias. It's what shows up on the board, so make it one you'd be happy to see next to a number." />
              <div className="grid gap-5 sm:grid-cols-2" data-in>
                <Field id="alias" label="Scout alias" hint="e.g. Dune Runner, Chai & Charts"><input id="alias" value={a.alias} onChange={(e) => set("alias", e.target.value)} maxLength={30} /></Field>
                <Field id="city" label="Home city">
                  <select id="city" value={a.city} onChange={(e) => set("city", e.target.value)}>
                    <option value="">Choose</option>
                    {ORIGINS.map((o) => <option key={o.slug}>{o.name}</option>)}
                    <option>Somewhere else</option>
                  </select>
                </Field>
                <Field id="college" label="College"><input id="college" value={a.college} onChange={(e) => set("college", e.target.value)} maxLength={120} /></Field>
                <Field id="year" label="Year">
                  <select id="year" value={a.year} onChange={(e) => set("year", e.target.value)}>
                    <option value="">Choose</option>
                    {YEARS.map((y) => <option key={y}>{y}</option>)}
                  </select>
                </Field>
                <Field id="ig" label="Instagram" hint="Optional"><input id="ig" value={a.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@handle" maxLength={60} /></Field>
              </div>
            </>
          )}

          {stage === "trail" && (
            <>
              <Head no="02" kicker="Choose a trail" title={<>Which place would you <em className="font-normal italic text-champagne">champion first?</em></>} line="Pick one or two. You'll still be able to share all six. This is just where your head is at." />
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-in>
                {places.map((p) => {
                  const on = a.trails.includes(p.slug);
                  return (
                    <li key={p.slug}>
                      <button type="button" onClick={() => toggle("trails", p.slug, 2)} aria-pressed={on} className={`group relative block aspect-[3/4] w-full overflow-hidden rounded-3xl border text-left transition-colors ${on ? "border-champagne" : "border-night-line hover:border-ivory/40"}`}>
                        {p.img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.img} alt="" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-slow ${on ? "" : "opacity-80 group-hover:opacity-100"}`} />
                        ) : <span className="atmosphere absolute inset-0" />}
                        <span className="scrim-bottom absolute inset-0" />
                        <span className="absolute inset-x-3 bottom-3 grid gap-0.5">
                          <span className="t-meta !text-[0.625rem] text-champagne">{p.number}</span>
                          <span className="font-[family-name:var(--font-display)] text-[1.25rem] font-light leading-none text-ivory">{p.city}</span>
                        </span>
                        {on ? <span className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-champagne text-ink"><Icon name="check" size={14} /></span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {stage === "voice" && (
            <>
              <Head no="03" kicker="Find your voice" title={<>How do you <em className="font-normal italic text-champagne">tell people?</em></>} line="There's no right answer. We just want to know where you're strongest, and where you'll share." />
              <ul className="grid gap-3 sm:grid-cols-2" data-in>
                {VOICES.map(([id, name, line]) => (
                  <li key={id}>
                    <button type="button" onClick={() => set("voice", id)} aria-pressed={a.voice === id} className={`grid h-full w-full gap-2 rounded-3xl border p-5 text-left transition-colors ${a.voice === id ? "border-champagne bg-night-800" : "border-night-line hover:border-ivory/40"}`}>
                      <span className="font-[family-name:var(--font-display)] text-[1.5rem] font-light leading-none">{name}</span>
                      <span className="text-[0.9375rem] text-ivory-muted">{line}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="grid gap-3" data-in>
                <p className="t-meta text-ivory-muted">Where will you share? (pick any)</p>
                <div className="flex flex-wrap gap-2">
                  {CHANNELS.map((c) => (
                    <button key={c} type="button" className="chip text-ivory" aria-pressed={a.channels.includes(c)} onClick={() => toggle("channels", c, 7)}>{c}</button>
                  ))}
                </div>
              </div>
            </>
          )}

          {stage === "rules" && (
            <>
              <Head no="04" kicker={`Know the rules · ${quizAt + 1} of ${QUIZ.length}`} title={<>Four quick questions. <em className="font-normal italic text-champagne">No trick ones.</em></>} line="This is the whole rulebook, delivered as a quiz. Get it right the first time for bonus XP." />
              <div className="grid gap-4" data-in key={quizAt}>
                <p className="font-[family-name:var(--font-display)] text-[1.75rem] font-light leading-tight">{q.q}</p>
                <ul className="grid gap-3">
                  {q.options.map((o, i) => {
                    const solved = picked === q.answer;
                    const right = i === q.answer;
                    const chosen = picked === i;
                    return (
                      <li key={o}>
                        <button
                          type="button"
                          disabled={solved}
                          onClick={() => {
                            setPicked(i);
                            // Only the first attempt at each question earns bonus XP.
                            if (a.quizFirstTry.length === quizAt) {
                              setA((p) => ({ ...p, quizFirstTry: [...p.quizFirstTry, i === q.answer] }));
                              if (i === q.answer) pop(`+${XP_QUIZ} XP, first try`);
                            }
                          }}
                          className={`flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-colors ${
                            solved && right ? "border-ok-night bg-night-800" : chosen && !right ? "border-terracotta" : "border-night-line hover:border-ivory/40"
                          }`}
                        >
                          <span>{o}</span>
                          {solved && right ? <Icon name="check" size={18} className="text-ok-night" /> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {picked !== null && (
                  <div className="grid gap-4 rounded-2xl bg-night-800 p-4">
                    <p className="text-[0.9375rem] leading-relaxed text-ivory/90">
                      <strong className="font-semibold text-champagne">{picked === q.answer ? "Yes. " : "Not quite. "}</strong>
                      {q.why}
                    </p>
                    {picked === q.answer ? (
                      <button
                        type="button"
                        className="btn btn-primary-night justify-self-start"
                        onClick={() => { setPicked(null); if (quizAt < QUIZ.length - 1) setQuizAt(quizAt + 1); else next(); }}
                      >
                        {quizAt < QUIZ.length - 1 ? "Next question" : "Rules learned"}
                      </button>
                    ) : (
                      <button type="button" className="btn btn-ghost-night justify-self-start" onClick={() => setPicked(null)}>Try again</button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {stage === "pledge" && (
            <>
              <Head no="05" kicker="Take the pledge" title={<>Three promises. <em className="font-normal italic text-champagne">Then the stamp.</em></>} line="The programme only works if people can trust a Scout. This is what that means." />
              <ul className="grid gap-3" data-in>
                {PLEDGES.map((p, i) => (
                  <li key={p}>
                    <label className="check rounded-2xl border border-night-line p-4">
                      <input type="checkbox" checked={pledges[i]} onChange={() => setPledges((x) => x.map((v, j) => (j === i ? !v : v)))} className="!accent-[#C7A86B]" />
                      <span className="text-[0.9375rem]">{p}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="grid gap-5 sm:max-w-sm" data-in>
                <Field id="sign" label="Sign with your full name"><input id="sign" value={a.pledgedAs} onChange={(e) => set("pledgedAs", e.target.value)} autoComplete="name" /></Field>
              </div>
              {error ? <p role="alert" className="text-[0.9375rem] text-champagne">{error}</p> : null}
            </>
          )}

          {stage === "done" && (
            <div className="grid gap-10">
              <div className="grid gap-3">
                <p data-done-in className="t-meta text-champagne opacity-0">Passport stamped</p>
                <h1 data-done-in className="t-display-l opacity-0">Welcome, <em className="font-normal italic text-champagne">{a.alias || "Scout"}.</em></h1>
              </div>
              <div data-passport className="relative grid max-w-2xl gap-6 rounded-3xl border border-night-line bg-night-800 p-6 sm:p-10">
                <p className="t-meta text-ivory-muted">Scout passport · {a.alias || "Scout"} · {a.city || "India"}</p>
                <ul className="grid grid-cols-3 justify-items-center gap-x-4 gap-y-8 sm:grid-cols-5" aria-label="Your five stamps">
                  {STAGES.map((st, i) => (
                    <li key={st.id} data-stamp className="opacity-0" aria-label={st.label}>
                      <InkStamp label={st.label} no={st.no} color={i % 2 ? "#C7A86B" : "#b4583a"} size={108} />
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid max-w-xl gap-5">
                <p data-done-in className="text-[1.0625rem] leading-relaxed text-ivory/90 opacity-0">
                  You earned {xp} XP and finished as a <strong className="font-semibold text-champagne">{LEVELS[LEVELS.length - 1]}</strong>. Your personal link and QR code are ready. Go and tell someone about a place.
                </p>
                <div data-done-in className="flex flex-col gap-3 opacity-0 sm:flex-row">
                  <Link href="/scouts/home/" className="btn btn-primary-night">Open your Scout home</Link>
                  <Link href="/destinations/" className="btn btn-ghost-night">Look around first</Link>
                </div>
              </div>
            </div>
          )}

          {/* Navigation */}
          {stage !== "done" && stage !== "rules" ? (
            <div className="flex items-center gap-4 border-t border-night-line pt-6" data-in>
              {stageIndex > 0 ? <button type="button" className="link-arrow" onClick={() => setStage(STAGES[stageIndex - 1].id)}>Back</button> : <span />}
              {stage === "pledge" ? (
                <button type="button" disabled={!canNext || busy} onClick={finish} className="btn btn-primary-night ml-auto">{busy ? "Stamping…" : "Stamp my passport"}</button>
              ) : (
                <button type="button" disabled={!canNext} onClick={next} className="btn btn-primary-night ml-auto">Continue</button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}


/**
 * A rubber stamp: double ring, lettering set round the circle, a big numeral,
 * and edges roughened with a turbulence filter so it reads as ink, not vector.
 */
function InkStamp({ label, no, color, size = 132, rotate = 0 }: { label: string; no: string; color: string; size?: number; rotate?: number }) {
  const id = `ink-${no}`;
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} style={{ transform: `rotate(${rotate}deg)`, overflow: "visible" }} aria-hidden>
      <defs>
        <filter id={`${id}-rough`} x="-8%" y="-8%" width="116%" height="116%">
          <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed={Number(no)} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" />
        </filter>
        <path id={`${id}-ring`} d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
      </defs>
      <g filter={`url(#${id}-rough)`} fill="none" stroke={color}>
        <circle cx="100" cy="100" r="93" strokeWidth="5" />
        <circle cx="100" cy="100" r="84" strokeWidth="1.6" />
        <circle cx="100" cy="100" r="52" strokeWidth="1.4" strokeDasharray="2 5" />
        <text fill={color} stroke="none" fontFamily="var(--font-mono)" fontSize="14.5" fontWeight="600">
          <textPath href={`#${id}-ring`} textLength="448" lengthAdjust="spacing">{`${label.toUpperCase()} · One X Destiny · `}</textPath>
        </text>
        <text x="100" y="118" textAnchor="middle" fill={color} stroke="none" fontFamily="var(--font-display)" fontSize="58" fontWeight="200">{no}</text>
      </g>
    </svg>
  );
}

/** A burst of ink flecks where a stamp lands. */
function burst(host: HTMLElement, x: number, y: number, color: string) {
  for (let i = 0; i < 12; i++) {
    const dot = document.createElement("span");
    const size = gsap.utils.random(3, 8);
    Object.assign(dot.style, { position: "absolute", left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`, borderRadius: "999px", background: color, pointerEvents: "none" });
    host.appendChild(dot);
    const a = (i / 12) * Math.PI * 2 + gsap.utils.random(-0.3, 0.3);
    const d = gsap.utils.random(50, 120);
    gsap.to(dot, { x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.2, duration: DURATION.slow, ease: EASE.standard, onComplete: () => dot.remove() });
  }
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="surface-night grid min-h-[calc(100svh-76px)] place-items-center px-5 py-20">
      <div className="grid max-w-lg justify-items-start gap-5">{children}</div>
    </div>
  );
}

function Head({ no, kicker, title, line }: { no: string; kicker: string; title: React.ReactNode; line: string }) {
  return (
    <header className="grid gap-4">
      <p data-in className="t-meta text-champagne">{no} · {kicker}</p>
      <h1 data-in className="t-display-m max-w-2xl">{title}</h1>
      <p data-in className="measure text-[1.0625rem] leading-relaxed text-ivory-muted">{line}</p>
    </header>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}{hint ? <span className="ml-2 font-normal normal-case tracking-normal opacity-60">{hint}</span> : null}</label>
      {children}
    </div>
  );
}

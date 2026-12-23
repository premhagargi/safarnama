"use client";
/**
 * How to take a photo we can use, shown once per device for each upload link
 * when the passports page opens, and any time from "How to take a good photo".
 * It only ever opens on top of the page; closing it, at any step, leaves the
 * page ready to use.
 *
 * Drawn from what ID-check companies ask for (Stripe, Sumsub, Onfido, Persona):
 * the whole page in frame with all four corners, flat, no glare or shadow, sharp
 * enough to read the two machine lines; and for a visa photo, a plain white
 * background with the face straight on. Every picture is drawn here: no images.
 */
import { useId, useState, useSyncExternalStore } from "react";
import { Modal } from "@/components/ui/Modal";

/**
 * Seen once on this device for each upload link: the saved value is the link's
 * closing time, so a fresh link from us shows the guide again, and seen-marks
 * for links that have closed are cleared out.
 */
const PREFIX = "oxd-photo-guide:";
const EVENT = "oxd-photo-guide";

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const seenFor = (booking: string, closesAt: number) => {
  try {
    return localStorage.getItem(PREFIX + booking) === String(closesAt) && Date.now() < closesAt;
  } catch {
    return true; // Storage blocked: don't keep popping up.
  }
};
const markSeen = (booking: string, closesAt: number) => {
  try {
    localStorage.setItem(PREFIX + booking, String(closesAt));
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(PREFIX) && Number(localStorage.getItem(k)) < Date.now()) localStorage.removeItem(k);
    }
  } catch {
    /* nothing to keep */
  }
  window.dispatchEvent(new Event(EVENT));
};

type Step = { title: string; tips: string[]; good: Scene; bad: Scene; goodNote: string; badNote: string };
type Scene = "framed" | "cropped" | "even" | "glare" | "sharp" | "blurry" | "portrait" | "busy";

const PASSPORT_STEPS: Step[] = [
  {
    title: "Get the whole page in",
    tips: ["Lay the passport flat on a dark table, open at the page with your photo.", "Keep all four corners inside the picture, with a little table around them."],
    good: "framed",
    bad: "cropped",
    goodNote: "All four corners",
    badNote: "A corner cut off",
  },
  {
    title: "Even light, no glare",
    tips: ["Stand near a window or under a ceiling light. Turn the flash off.", "Tilt the phone a little if a white patch covers any text."],
    good: "even",
    bad: "glare",
    goodNote: "Every word readable",
    badNote: "Flash glare on the text",
  },
  {
    title: "Sharp enough to read",
    tips: ["Hold steady and tap the screen to focus on the page.", "Check you can read the two lines of letters and arrows at the bottom."],
    good: "sharp",
    bad: "blurry",
    goodNote: "Bottom lines sharp",
    badNote: "Blurred, can't be read",
  },
];

const VISA_STEP: Step = {
  title: "The visa photo",
  tips: ["A recent photo, taken in the last 6 months, on a plain white background.", "Face the camera straight on, eyes open, no glasses or cap."],
  good: "portrait",
  bad: "busy",
  goodNote: "Plain white, face straight",
  badNote: "Busy background, sunglasses",
};

export function PhotoGuide({ visaPhoto, bookingNumber, closesAt }: { visaPhoto: boolean; bookingNumber: string; closesAt: number }) {
  const seen = useSyncExternalStore(subscribe, () => seenFor(bookingNumber, closesAt), () => true);
  const [asked, setAsked] = useState(false);
  const [step, setStep] = useState(0);
  const titleId = useId();
  const steps = visaPhoto ? [...PASSPORT_STEPS, VISA_STEP] : PASSPORT_STEPS;
  const open = asked || !seen;
  const s = steps[step];
  const last = step === steps.length - 1;

  const close = () => {
    markSeen(bookingNumber, closesAt);
    setAsked(false);
    setStep(0);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setStep(0);
          setAsked(true);
        }}
        className="inline-flex min-h-11 items-center gap-2 justify-self-start text-sm font-medium text-ink underline decoration-paper-line underline-offset-4 hover:decoration-ink"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
          <rect x="2.75" y="5.5" width="14.5" height="10.5" rx="2.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7.25 5.5 8.4 3.75h3.2l1.15 1.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="10" cy="10.75" r="2.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        How to take a good photo
      </button>

      <Modal
        isOpen={open}
        onClose={close}
        size="md"
        labelledBy={titleId}
        closeAriaLabel="Close the photo guide"
        header={
          <div className="grid gap-0.5">
            <p className="t-meta text-ink-muted tnum">
              Step {step + 1} of {steps.length}
            </p>
            <h2 id={titleId} className="t-title text-ink">
              {s.title}
            </h2>
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-3">
            <ol className="flex gap-1.5" aria-label="Progress">
              {steps.map((_, i) => (
                <li key={i} aria-current={i === step ? "step" : undefined} className={`h-1.5 rounded-full transition-all duration-200 motion-reduce:transition-none ${i === step ? "w-5 bg-ink" : "w-1.5 bg-paper-line"}`} />
              ))}
            </ol>
            <div className="flex gap-2">
              {step > 0 && (
                <button type="button" onClick={() => setStep(step - 1)} className="btn btn-ghost-paper">
                  Back
                </button>
              )}
              <button type="button" onClick={() => (last ? close() : setStep(step + 1))} className="btn btn-crimson min-w-28">
                {last ? "Got it" : "Next"}
              </button>
            </div>
          </div>
        }
      >
        <div className="grid gap-5">
          <div className="grid grid-cols-2 gap-3">
            <Example scene={s.good} good note={s.goodNote} />
            <Example scene={s.bad} good={false} note={s.badNote} />
          </div>
          <ul className="grid min-h-[6.5rem] content-start gap-2 text-ink-soft">
            {s.tips.map((t) => (
              <li key={t} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-ink-muted" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    </>
  );
}

function Example({ scene, good, note }: { scene: Scene; good: boolean; note: string }) {
  return (
    <figure className="grid gap-2">
      <div className={`overflow-hidden rounded-2xl border ${good ? "border-paper-line" : "border-crimson/30"}`}>
        <SceneArt scene={scene} />
      </div>
      <figcaption className="flex items-start gap-1.5 text-sm">
        <span aria-hidden="true" className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${good ? "bg-ok-paper text-ink" : "bg-crimson text-paper-0"}`}>
          <svg viewBox="0 0 12 12" className="h-2.5 w-2.5">
            {good ? (
              <path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M3.25 3.25l5.5 5.5M8.75 3.25l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            )}
          </svg>
        </span>
        <span className={good ? "text-ink" : "text-crimson-deep"}>
          <span className="sr-only">{good ? "Like this: " : "Not like this: "}</span>
          {note}
        </span>
      </figcaption>
    </figure>
  );
}

/* ─── Drawings ─────────────────────────────────────────────────────────────── */

const TABLE = "#3a332d";
const PAGE = "#fbf7f0";
const LINE = "#cfc4b4";
const INK = "#2b2622";

/** The open passport's photo page, drawn at a 0..200 × 0..140 box. */
function PassportPageArt({ blur = false }: { blur?: boolean }) {
  return (
    <g filter={blur ? "url(#pg-blur)" : undefined}>
      <rect x="0" y="0" width="200" height="140" rx="6" fill={PAGE} />
      <rect x="12" y="16" width="44" height="56" rx="3" fill="#e8dfd2" />
      <circle cx="34" cy="36" r="9" fill="#cdbfad" />
      <path d="M20 70c2-12 26-12 28 0" fill="#cdbfad" />
      {[18, 30, 42, 54, 66].map((y) => (
        <g key={y}>
          <rect x="66" y={y} width="34" height="3" rx="1.5" fill={LINE} />
          <rect x="66" y={y + 5} width={y % 24 === 18 ? 70 : 56} height="4" rx="2" fill={INK} opacity="0.7" />
        </g>
      ))}
      <rect x="0" y="100" width="200" height="40" fill="#f1ebe0" />
      <text x="10" y="116" fontFamily="ui-monospace, monospace" fontSize="9.5" letterSpacing="0.6" fill={INK}>
        P&lt;INDSAMPLE&lt;&lt;ASHA&lt;&lt;&lt;&lt;&lt;&lt;
      </text>
      <text x="10" y="131" fontFamily="ui-monospace, monospace" fontSize="9.5" letterSpacing="0.6" fill={INK}>
        K1234567&lt;6IND9403025F&lt;&lt;
      </text>
    </g>
  );
}

export function SceneArt({ scene }: { scene: Scene }) {
  const id = useId().replace(/:/g, "");
  if (scene === "portrait" || scene === "busy") return <PortraitArt busy={scene === "busy"} />;
  const frame = (
    <g stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.9">
      <path d="M14 30V14h16M226 30V14h-16M14 150v16h16M226 150v16h-16" />
    </g>
  );
  return (
    <svg viewBox="0 0 240 180" className="block h-auto w-full" role="img" aria-hidden="true">
      <defs>
        <filter id="pg-blur" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <radialGradient id={`glare-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff" stopOpacity="1" />
          <stop offset="55%" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`view-${id}`}>
          <rect width="240" height="180" />
        </clipPath>
      </defs>
      <rect width="240" height="180" fill={TABLE} />
      <g clipPath={`url(#view-${id})`}>
        {scene === "cropped" ? (
          <g transform="translate(78 58) rotate(-4)">
            <PassportPageArt />
          </g>
        ) : (
          <g transform="translate(20 20)">
            <PassportPageArt blur={scene === "blurry"} />
          </g>
        )}
        {scene === "glare" && (
          <>
            <ellipse cx="128" cy="70" rx="62" ry="40" fill={`url(#glare-${id})`} />
            <path d="M20 160 L240 120 L240 180 L20 180Z" fill="#000" opacity="0.22" />
          </>
        )}
      </g>
      {frame}
    </svg>
  );
}

function PortraitArt({ busy }: { busy: boolean }) {
  return (
    <svg viewBox="0 0 240 180" className="block h-auto w-full" role="img" aria-hidden="true">
      <rect width="240" height="180" fill={busy ? "#7d8f6a" : "#ffffff"} />
      {busy && (
        <g opacity="0.55">
          <rect x="0" y="0" width="80" height="120" fill="#5e6e4f" />
          <rect x="170" y="20" width="70" height="160" fill="#a3866a" />
          <circle cx="200" cy="40" r="18" fill="#d9c27a" />
          <path d="M0 140 Q60 110 120 140 T240 135 V180 H0Z" fill="#4c5a40" />
        </g>
      )}
      <g transform={busy ? "translate(22 6) rotate(8 120 110)" : undefined}>
        <path d="M60 180c4-38 32-54 60-54s56 16 60 54" fill="#9b8775" />
        <rect x="108" y="112" width="24" height="20" rx="6" fill="#d7b59a" />
        <ellipse cx="120" cy="82" rx="30" ry="37" fill="#e2c2a6" />
        <path d="M90 76c0-26 14-38 30-38s30 12 30 38c-6-12-18-18-30-18s-24 6-30 18z" fill="#3b2f28" />
        {busy ? (
          <g>
            <rect x="96" y="76" width="21" height="12" rx="5" fill="#1f1a17" />
            <rect x="123" y="76" width="21" height="12" rx="5" fill="#1f1a17" />
            <path d="M117 81h6" stroke="#1f1a17" strokeWidth="2.5" />
          </g>
        ) : (
          <g fill="#3b2f28">
            <circle cx="108" cy="82" r="3" />
            <circle cx="132" cy="82" r="3" />
          </g>
        )}
        <path d="M112 101q8 4 16 0" fill="none" stroke="#a5755c" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      {!busy && (
        <g stroke="#cfc4b4" strokeWidth="1.25" strokeDasharray="3 4" fill="none">
          <path d="M120 10v160" />
          <ellipse cx="120" cy="82" rx="38" ry="46" />
        </g>
      )}
    </svg>
  );
}

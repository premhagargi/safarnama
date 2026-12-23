import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";
import type { Step } from "@/lib/trip-stage";

const WHO = { you: "With you", us: "With us" } as const;

/** Where things stand, top to bottom, and whose move each one is. */
export function TripSteps({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid">
      {steps.map((s, i) => (
        <li key={`${i}-${s.title}`} className="relative grid grid-cols-[24px_minmax(0,1fr)_auto] gap-x-3.5 pb-5 last:pb-0">
          {i < steps.length - 1 ? (
            <span aria-hidden className="absolute bottom-0.5 left-[10.5px] top-[27px] w-[3px] bg-[radial-gradient(circle,var(--color-paper-line)_1.4px,transparent_1.7px)] bg-[length:3px_7px]" />
          ) : null}
          <span
            aria-hidden
            className={`mt-px grid h-6 w-6 place-items-center rounded-full ${
              s.state === "done"
                ? "bg-[#2b5a43] text-white"
                : s.state === "now"
                  ? s.who === "you"
                    ? "border-[7px] border-crimson bg-paper-0"
                    : "border-[7px] border-ink/70 bg-paper-0"
                  : "border-[2.5px] border-paper-line bg-paper-0"
            }`}
          >
            {s.state === "done" ? <HouseIcon name="check" size={14} strokeWidth={2.6} /> : null}
          </span>
          <span className="min-w-0">
            <span className={`block text-base leading-6 text-ink ${s.state === "done" ? "font-medium" : "font-semibold"}`}>
              {s.title}
              <span className="sr-only">{s.state === "done" ? ", done" : s.state === "now" ? ", in progress" : ", later"}</span>
            </span>
          </span>
          {s.who && s.state !== "done" ? (
            <span className={`text-sm font-semibold leading-6 ${s.who === "you" && s.state === "now" ? "text-crimson-deep" : "text-ink-muted"}`}>{WHO[s.who]}</span>
          ) : null}
          {s.detail ? <span className="col-span-2 col-start-2 text-[0.9375rem] leading-snug text-ink-muted">{s.detail}</span> : null}
        </li>
      ))}
    </ol>
  );
}

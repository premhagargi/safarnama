import { Scene } from "@/components/art/Scene";
import type { Destination } from "@/data/types";

/**
 * The Destination Card (plan §5): 63 × 88 mm portrait. One component renders
 * the web preview, the hero object and — later — share images and print proofs.
 * Text sizes are in container-query units so the card scales as one object.
 */

export interface CardData {
  destination: Pick<Destination, "slug" | "number" | "city" | "coordinates" | "accent" | "ground">;
  tripName: string;
  year: string;
  /** Back-of-card fields. Sample values make it obvious this is a preview. */
  traveller?: string;
  member?: string;
  dates?: string;
  from?: string;
  serial?: string;
}

export function CardFront({ data, idSuffix = "card" }: { data: CardData; idSuffix?: string }) {
  const d = data.destination;
  return (
    <div className="frame relative h-full w-full overflow-hidden bg-night-900 text-ivory [container-type:inline-size]">
      <Scene destination={{ ...d }} orientation="portrait" priority sizes="(min-width: 1024px) 420px, 70vw" decorative className="absolute inset-0" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(11_10_8/0.65)_0%,transparent_22%,transparent_52%,rgb(11_10_8/0.92)_80%)]" />
      <div className="absolute inset-x-[7cqw] top-[7cqw] z-10 flex items-start justify-between">
        <span className="font-[family-name:var(--font-mono)] text-[3.6cqw] uppercase tracking-[0.18em] text-ivory/85">ONE-X-DESTINY</span>
        <span className="text-right font-[family-name:var(--font-mono)] text-[3.6cqw] uppercase leading-[1.25] tracking-[0.14em] text-champagne">
          Destination
          <br />
          <span className="text-[9cqw] leading-none tracking-[0.02em]">{d.number}</span>
        </span>
      </div>
      <div className="absolute inset-x-[7cqw] bottom-[7cqw] z-10 grid gap-[2.4cqw]">
        <span className="font-[family-name:var(--font-display)] text-[12.5cqw] font-extralight uppercase leading-[0.9] tracking-[0.04em]">{d.city}</span>
        <span className="font-[family-name:var(--font-display)] text-[5.6cqw] italic leading-tight text-ivory/85">{data.tripName}</span>
        <div className="mt-[1.5cqw] flex items-center gap-[2.5cqw] text-champagne">
          <span className="h-px flex-1 bg-champagne/80" />
          <span className="font-[family-name:var(--font-mono)] text-[3.2cqw] uppercase tracking-[0.08em] whitespace-nowrap">{d.coordinates}</span>
          <span className="h-px w-[6cqw] bg-champagne/80" />
        </div>
        <span className="font-[family-name:var(--font-mono)] text-[3.2cqw] tracking-[0.2em] text-ivory/60">{data.year}</span>
      </div>
    </div>
  );
}

/** Deterministic QR-like mark for previews (not a scannable code). */
function PseudoQr({ seed }: { seed: string }) {
  const n = 21;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const cells: string[] = [];
  const finder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (finder(x, y)) continue;
      h = (h * 1103515245 + 12345) >>> 0;
      if ((h >>> 16) % 2) cells.push(`M${x} ${y}h1v1h-1z`);
    }
  const fp = (x: number, y: number) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="h-full w-full" aria-hidden shapeRendering="crispEdges">
      <path d={cells.join("") + fp(0, 0) + fp(n - 7, 0) + fp(0, n - 7)} fill="#16140F" fillRule="evenodd" />
    </svg>
  );
}

export function CardBack({ data }: { data: CardData }) {
  const row = (k: string, v: string) => (
    <div className="flex items-baseline justify-between gap-[3cqw] border-b border-ink/15 pb-[1.6cqw]">
      <span className="font-[family-name:var(--font-mono)] text-[3cqw] uppercase tracking-[0.14em] text-ink-muted">{k}</span>
      <span className="font-[family-name:var(--font-mono)] text-[3.6cqw] uppercase tracking-[0.06em] text-ink">{v}</span>
    </div>
  );
  return (
    <div className="frame frame--paper relative h-full w-full overflow-hidden bg-paper-50 text-ink [container-type:inline-size]">
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(rgb(22 20 15 / 0.05) 1px, transparent 1px), radial-gradient(rgb(22 20 15 / 0.035) 1px, transparent 1px)",
          backgroundSize: "7px 7px, 11px 11px",
          backgroundPosition: "0 0, 3px 5px",
        }}
      />
      <div className="relative z-10 flex h-full flex-col p-[8cqw]">
        <div className="flex items-start justify-between">
          <span className="font-[family-name:var(--font-mono)] text-[3.4cqw] uppercase tracking-[0.18em]">ONE-X-DESTINY · Member</span>
          <span className="font-[family-name:var(--font-mono)] text-[3.4cqw] tracking-[0.1em] text-brass">{data.destination.number}</span>
        </div>
        <div className="mt-[7cqw] font-[family-name:var(--font-display)] text-[9cqw] font-extralight leading-none">{data.traveller ?? "Your name"}</div>
        <div className="mt-[1.5cqw] font-[family-name:var(--font-mono)] text-[3.8cqw] tracking-[0.12em] text-brass">{data.member ?? "OXD-000000"}</div>
        <div className="mt-[6cqw] grid gap-[2.2cqw]">
          {row("Dates", data.dates ?? "—")}
          {row("From", data.from ?? "—")}
          {row("Serial", data.serial ?? `${data.destination.number} / 0000`)}
        </div>
        <div className="mt-auto flex items-end justify-between gap-[5cqw]">
          <div className="grid flex-1 gap-[1.5cqw]">
            <div className="h-[9cqw] border-b border-ink/50" />
            <span className="font-[family-name:var(--font-mono)] text-[2.8cqw] uppercase tracking-[0.14em] text-ink-muted">Signed by your Host</span>
          </div>
          <div className="grid aspect-square w-[22cqw] place-items-center rounded-full border border-dashed border-brass/60">
            <span className="text-center font-[family-name:var(--font-mono)] text-[2.4cqw] uppercase leading-tight tracking-[0.1em] text-brass/80">
              Return
              <br />
              stamp
            </span>
          </div>
          <div className="w-[22cqw]">
            <PseudoQr seed={data.destination.slug + data.tripName} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Flat card, front or back, for static placements. */
export function DestinationCard({ data, side = "front", className = "", idSuffix }: { data: CardData; side?: "front" | "back"; className?: string; idSuffix?: string }) {
  return (
    <div className={`aspect-[63/88] w-full shadow-[0_24px_64px_rgb(0_0_0/0.35)] ${className}`}>
      {side === "front" ? <CardFront data={data} idSuffix={idSuffix} /> : <CardBack data={data} />}
    </div>
  );
}

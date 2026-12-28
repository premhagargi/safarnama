"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, guestMessage } from "@/lib/client-api";
import { logout, useSession } from "@/lib/scout-session";
import { Icon } from "@/components/ui/Icon";
import { QrCode } from "./QrCode";
import { toast } from "sonner";

export interface LinkTrip {
  slug: string;
  name: string;
  type: "tour" | "vacation";
}

interface ScoutMe {
  id: string;
  cohort: string | null;
  user: { name: string | null; email: string };
  referral: { code: string; link: string; clicks: number; conversions: number; unlockPayload: { description?: string; message?: string } | null } | null;
  stats: { totalReferrals: number; totalConverted: number };
  rewards: { id: string; data: { type?: string; title?: string; amount?: number; notes?: string }; status: string; awardedAt: string | null; createdAt: string }[];
}
interface Referrals {
  code: string | null;
  clicks: number;
  leads?: { id: string; firstName: string; createdAt: string; city: string | null }[];
  conversions: { id: string; fullName: string; createdAt: string; revealedDestination: string | null }[];
}
interface Board {
  season: string;
  top: { rank: number; name: string; points: number; you: boolean }[];
  me: {
    rank: number; of: number; points: number; provisional: number; final: number;
    paidSeats: number; travelledSeats: number; leads: number; clicks: number;
    gapToNext: number; nextName: string | null; passProgress: number; passSeatsNeeded: number;
  } | null;
}

const ordinal = (n: number) => String(n).padStart(2, "0");
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
};
const first = (full: string) => full.trim().split(/\s+/)[0];

/**
 * The Scout's home. Everything here comes from the real APIs:
 *   /api/scouts/me           profile, link, rewards
 *   /api/scouts/referrals    who the link has brought (first names only)
 *   /api/scouts/leaderboard  the board, rank, gap to the next Scout, Scout Pass progress
 * and points are derived on the server from confirmed bookings, never edited by hand.
 */
export function ScoutHome({ trips, origin }: { trips: LinkTrip[]; origin: string }) {
  const router = useRouter();
  const { me } = useSession();
  const [data, setData] = useState<{ me: ScoutMe; refs: Referrals; board: Board } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, refs, board] = await Promise.all([
        api<ScoutMe>("/api/scouts/me"),
        api<Referrals>("/api/scouts/referrals"),
        api<Board>("/api/scouts/leaderboard"),
      ]);
      setData({ me: m, refs, board });
    } catch (e) {
      setErr(guestMessage(e, "Check your connection and try again."));
    }
  }, []);

  useEffect(() => {
    if (me === null) router.replace("/scouts/enter/");
    else if (me && me.role === "SCOUT" && !me.scout?.onboardedAt) router.replace("/scouts/trail/");
    else if (me && me.role === "SCOUT") load();
  }, [me, router, load]);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      const isCode = key === "code" || (!text.startsWith("http") && text.length < 20);
      toast.success(isCode ? "Referral code copied" : "Referral link copied", { description: text });
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1800);
    } catch {
      toast.error("Couldn't copy it", { description: `Select it and copy it yourself: ${text}` });
    }
  };

  const share = async (url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "One X Destiny", text: "Six places across India, taken slowly. Have a look:", url });
        return;
      } catch {
        /* cancelled */
      }
    }
    copy("share", url);
  };

  if (me && me.role !== "SCOUT") {
    return (
      <Frame>
        <h1 className="t-display-m">Scout home is for <em className="font-normal italic">Scouts.</em></h1>
        <Link href="/admin/" className="btn btn-primary-paper justify-self-start">Open the admin</Link>
      </Frame>
    );
  }
  if (err) {
    return (
      <Frame>
        <div role="alert" className="grid justify-items-start gap-4">
          <h1 className="t-display-m">We couldn&rsquo;t load your trail.</h1>
          <p className="text-ink-soft">{err}</p>
          <button
            type="button"
            onClick={() => {
              setErr(null);
              void load();
            }}
            className="btn btn-primary-paper"
          >
            Try again
          </button>
        </div>
      </Frame>
    );
  }
  if (!data) return <Frame><p className="text-ink-muted" role="status">Loading your trail…</p></Frame>;

  const { me: m, refs, board } = data;
  const code = m.referral?.code ?? "";
  const url = code ? `${origin}/r/${code}` : "";
  const bm = board.me;
  const leads = refs.leads ?? [];
  const people = [
    ...leads.map((l) => ({ id: l.id, name: l.firstName, when: l.createdAt, note: l.city ? `Saved their details · ${l.city}` : "Saved their details" })),
    ...refs.conversions.map((c) => ({ id: c.id, name: first(c.fullName), when: c.createdAt, note: c.revealedDestination ? `Joined the Explorer list · ${c.revealedDestination}` : "Joined the Explorer list" })),
  ].sort((a, b) => +new Date(b.when) - +new Date(a.when));

  return (
    <div className="surface-paper">
      <div className="wrap grid gap-14 py-12 lg:gap-20 lg:py-20">
        {/* Greeting + standing */}
        <header className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="grid gap-4">
            <p className="t-meta text-brass">{board.season}{m.cohort ? ` · ${m.cohort}` : ""}</p>
            <h1 className="t-display-m">Hello, <em className="font-normal italic">{first(m.user.name ?? "Scout")}.</em></h1>
            {bm ? (
              <p className="measure text-[1.0625rem] text-ink-muted">
                You&rsquo;re <strong className="tnum font-semibold text-ink">{ordinal(bm.rank)}</strong> of {bm.of}.{" "}
                {bm.gapToNext > 0 && bm.nextName ? <>That&rsquo;s <strong className="tnum font-semibold text-ink">{bm.gapToNext}</strong> points to {bm.nextName}.</> : bm.rank === 1 ? "You are leading the board." : "Your first paid seat puts you on the board."}
              </p>
            ) : null}
          </div>
          <button type="button" className="link-arrow justify-self-start" onClick={async () => {
            try {
              await logout();
              router.replace("/scouts/");
            } catch {
              toast.error("Couldn't sign you out", { description: "Check your connection and try again." });
            }
          }}>Sign out</button>
        </header>

        {/* Numbers */}
        {bm ? (
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-paper-line bg-paper-line lg:grid-cols-4">
            <Stat k="Points" v={bm.points} sub={`${bm.provisional} provisional · ${bm.final} final`} />
            <Stat k="Paid seats" v={bm.paidSeats} sub={`${bm.travelledSeats} travelled`} />
            <Stat k="Link clicks" v={refs.clicks} sub="scores nothing, but it's a start" />
            <Stat k="Leads" v={bm.leads} sub="people who left their details" />
          </dl>
        ) : null}

        {/* Link + QR */}
        <section aria-labelledby="link-h" className="grid gap-8 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div className="grid content-start gap-5">
            <p className="t-meta text-brass">Your link</p>
            <h2 id="link-h" className="t-heading-l">Share this. <em className="font-normal italic">Everything else is automatic.</em></h2>
            <p className="measure text-ink-muted">When someone opens it, we remember you for 30 days. If they leave their details or book in that time, you&rsquo;re credited.</p>
            <div className="flex flex-wrap items-stretch gap-3">
              <code className="tnum flex min-h-12 flex-1 items-center break-all rounded-full border border-paper-line bg-paper-0 px-5 font-[family-name:var(--font-mono)] text-[0.9375rem]">{url}</code>
              <button type="button" className="btn btn-primary-paper" onClick={() => copy("main", url)}>{copied === "main" ? "Copied" : "Copy"}</button>
              <button type="button" className="btn btn-ghost-paper" onClick={() => share(url)}><Icon name="arrow" size={15} /> Share</button>
            </div>
            <div className="grid gap-3 border-t border-paper-line pt-6">
              <p className="t-meta text-ink-muted">Or send a specific trip</p>
              <ul className="grid gap-px overflow-hidden rounded-3xl border border-paper-line bg-paper-line">
                {trips.map((t) => {
                  const tu = `${url}/${t.type === "tour" ? "tours" : "vacations"}/${t.slug}`;
                  return (
                    <li key={t.slug} className="flex items-center justify-between gap-4 bg-paper-0 px-4 py-3">
                      <span className="text-[0.9375rem]">{t.name}</span>
                      <button type="button" className="link-arrow !text-[0.75rem]" onClick={() => copy(t.slug, tu)}>{copied === t.slug ? "Copied" : "Copy link"}</button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          {url ? <QrCode value={url} name={`onex-${code}`} /> : null}
        </section>

        {/* Scout Pass */}
        {bm ? (
          <section aria-labelledby="pass-h" className="grid gap-5 rounded-3xl border border-paper-line bg-paper-0 p-6 sm:p-8">
            <p className="t-meta text-brass">The Scout Pass</p>
            <h2 id="pass-h" className="t-heading-l">A free trip, earned seat by seat.</h2>
            <p className="measure text-ink-muted">Enough travelled seats in a season earn a trip of your own. You&rsquo;re at <strong className="tnum text-ink">{bm.travelledSeats}</strong> of {bm.passSeatsNeeded}.</p>
            <span className="relative block h-2 bg-paper-100" role="progressbar" aria-valuemin={0} aria-valuemax={bm.passSeatsNeeded} aria-valuenow={bm.travelledSeats} aria-label="Progress to Scout Pass">
              <span className="absolute inset-y-0 left-0 block bg-brass transition-[width] duration-slow" style={{ width: `${bm.passProgress * 100}%` }} />
            </span>
          </section>
        ) : null}

        <div className="grid gap-14 lg:grid-cols-2 lg:gap-20">
          {/* Pipeline */}
          <section aria-labelledby="pipe-h" className="grid content-start gap-5">
            <p className="t-meta text-brass">Your people</p>
            <h2 id="pipe-h" className="t-heading-l">Who you&rsquo;ve brought</h2>
            {people.length ? (
              <ul className="border-t border-paper-line">
                {people.map((p) => (
                  <li key={p.id} className="flex items-baseline justify-between gap-4 border-b border-paper-line py-4">
                    <span><strong className="font-semibold">{p.name}</strong><span className="block text-[0.875rem] text-ink-muted">{p.note}</span></span>
                    <span className="t-meta whitespace-nowrap text-ink-muted">{ago(p.when)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-3xl border border-dashed border-paper-line bg-paper-0 p-6 text-ink-muted">Nobody yet. Send your link to one person you think would love Spiti or Varanasi. That&rsquo;s all it takes to start.</p>
            )}
            <p className="text-[0.8125rem] text-ink-muted">You see first names only. Scouts never see anyone&rsquo;s full details, and can&rsquo;t export them.</p>
          </section>

          {/* Board */}
          <section aria-labelledby="board-h" className="grid content-start gap-5">
            <p className="t-meta text-brass">The board</p>
            <h2 id="board-h" className="t-heading-l">Top ten</h2>
            {board.top.length ? (
              <ol className="border-t border-paper-line">
                {board.top.map((r) => (
                  <li key={r.rank} className={`flex items-baseline gap-4 border-b border-paper-line px-2 py-3 ${r.you ? "bg-paper-100 font-semibold" : ""}`}>
                    <span className="tnum t-meta w-8 text-brass">{ordinal(r.rank)}</span>
                    <span className="flex-1">{r.you ? `${r.name} (you)` : r.name}</span>
                    <span className="tnum">{r.points}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="text-ink-muted">The board fills in as the first seats are paid for.</p>}
            {bm && bm.rank > 10 ? <p className="tnum text-[0.9375rem]">Your row: <strong>{ordinal(bm.rank)}</strong> · {bm.points} points</p> : null}
            <p className="text-[0.8125rem] text-ink-muted">Points: 10 per paid Tour seat, 15 per Vacation seat, +10 per traveller who completes the trip. Cancelled or refunded bookings take their points back.</p>
          </section>
        </div>

        {/* Rewards */}
        <section aria-labelledby="rew-h" className="grid gap-5 border-t border-paper-line pt-12">
          <p className="t-meta text-brass">Rewards</p>
          <h2 id="rew-h" className="t-heading-l">Travel, not cash.</h2>
          {m.rewards.length ? (
            <ul className="grid gap-px overflow-hidden rounded-3xl border border-paper-line bg-paper-line sm:grid-cols-2">
              {m.rewards.map((r) => (
                <li key={r.id} className="grid gap-1 bg-paper-0 p-5">
                  <span className="t-meta text-ink-muted">{(r.data.type ?? "Reward").replace("_", " ")} · {r.status.toLowerCase()}</span>
                  <span className="font-semibold">{r.data.title ?? "Reward"}</span>
                  {r.data.notes ? <span className="text-[0.875rem] text-ink-muted">{r.data.notes}</span> : null}
                </li>
              ))}
            </ul>
          ) : <p className="measure text-ink-muted">Nothing earned yet. The team grants rewards as you hit milestones, and you&rsquo;ll see each one here.</p>}
        </section>
      </div>
    </div>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="surface-paper grid min-h-[60svh] place-items-center px-5 py-20"><div className="grid max-w-lg justify-items-start gap-5">{children}</div></div>;
}

function Stat({ k, v, sub }: { k: string; v: number; sub: string }) {
  return (
    <div className="grid gap-1.5 bg-paper-0 p-5 sm:p-6">
      <dt className="t-meta text-ink-muted">{k}</dt>
      <dd className="tnum t-stat">{v}</dd>
      <dd className="text-[0.8125rem] text-ink-muted">{sub}</dd>
    </div>
  );
}

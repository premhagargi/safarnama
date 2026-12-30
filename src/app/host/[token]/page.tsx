/**
 * The host's page for one departure, opened from a private link the team copies
 * in the CRM. Everything the host needs on the road, on a phone: who is coming,
 * their rooms, who to call for each of them, and the local emergency numbers.
 * Never indexed; the address is the key, so it is never sent on as a referrer.
 */
import type { Metadata } from "next";
import { departureMeta, manifestFor, roomingFrom, type ManifestLine } from "@/lib/admin/departures";
import { emergencyFor } from "@/data/emergency";
import { originName } from "@/data/origins";
import type { OriginCity } from "@/data/types";
import { readHostToken } from "@/lib/host-link";
import { dateSpan } from "@/lib/leave";
import { getPrisma } from "@/lib/prisma";
import { supportPhone } from "@/lib/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Host sheet",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const PAID = new Set(["CONFIRMED", "COMPLETED"]);
const telOf = (n: string) => `tel:${n.replace(/[^\d+]/g, "")}`;

type Loaded =
  | { ok: false; title: string; text: string }
  | { ok: true; meta: NonNullable<ReturnType<typeof departureMeta>>; host: { hostName: string; hostPhone: string | null; briefing: string | null }; lines: ManifestLine[] };

async function load(token: string): Promise<Loaded> {
  const gone = { ok: false as const, title: "This link doesn't open any more", text: "It may have been replaced, or the trip ended more than three days ago. Ask the team for the current link." };
  const claims = readHostToken(token);
  const prisma = getPrisma();
  if (!claims || !prisma) return gone;
  const meta = departureMeta(claims.departureId);
  if (!meta) return gone;
  const [host, link] = await Promise.all([
    prisma.departureHost.findUnique({ where: { departureId: claims.departureId } }).catch(() => null),
    prisma.hostLink.findUnique({ where: { departureId: claims.departureId } }).catch(() => null),
  ]);
  if (!host || !link || link.version !== claims.version) return gone;
  return { ok: true, meta, host, lines: await manifestFor(prisma, claims.departureId) };
}

export default async function HostSheet({ params }: { params: Promise<{ token: string }> }) {
  const found = await load((await params).token);
  if (!found.ok) {
    return (
      <section className="surface-paper section">
        <div className="wrap">
          <div className="mx-auto grid max-w-xl gap-4">
            <h1 className="t-display-m text-ink">{found.title}</h1>
            <p className="text-ink-soft">{found.text}</p>
          </div>
        </div>
      </section>
    );
  }

  const { meta, host, lines } = found;
  const going = lines.filter((l) => PAID.has(l.status));
  const notPaid = new Set(lines.filter((l) => !PAID.has(l.status)).map((l) => l.bookingNumber)).size;
  const rooms = roomingFrom(going);
  const bookings = [...new Set(going.map((l) => l.bookingNumber))].map((b) => going.filter((l) => l.bookingNumber === b));
  const local = emergencyFor(meta.trip.destination);
  const us = supportPhone();
  const call = "inline-flex min-h-10 flex-none items-center rounded-full bg-paper-100 px-4 text-[0.9375rem] font-semibold text-ink tnum hover:bg-paper-line";

  return (
    <section className="surface-paper section">
      <div className="wrap">
        <div className="mx-auto grid max-w-2xl gap-10">
          <header className="grid gap-2">
            <p className="text-sm font-semibold text-ink-muted">Host sheet for {host.hostName}</p>
            <h1 className="t-display-m text-ink">{meta.trip.name}</h1>
            <p className="text-lg text-ink-soft">
              {dateSpan(meta.dep.start, meta.dep.end)} {meta.dep.start.slice(0, 4)} · {going.length} {going.length === 1 ? "traveller" : "travellers"}, {rooms.length} {rooms.length === 1 ? "room" : "rooms"}
            </p>
            {notPaid > 0 ? (
              <p className="text-[0.9375rem] text-ink-muted">
                {notPaid} more {notPaid === 1 ? "booking hasn't" : "bookings haven't"} paid yet, so {notPaid === 1 ? "it isn't" : "they aren't"} listed. Reload this page on the day.
              </p>
            ) : null}
          </header>

          {host.briefing ? (
            <section aria-labelledby="brief-h" className="grid gap-2">
              <h2 id="brief-h" className="h-block">From the team</h2>
              <p className="whitespace-pre-line text-ink">{host.briefing}</p>
            </section>
          ) : null}

          <section aria-labelledby="pickup-h" className="grid gap-2">
            <h2 id="pickup-h" className="h-block">Pickups</h2>
            <ul className="grid gap-2">
              {meta.dep.origins.map((o) => (
                <li key={o.city} className="text-ink">
                  <span className="font-semibold">{originName(o.city as OriginCity)}:</span> {o.pickup}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="people-h" className="grid gap-3">
            <h2 id="people-h" className="h-block">Travellers</h2>
            {bookings.length === 0 ? <p className="text-ink-soft">No paid bookings on this date yet.</p> : null}
            <ol className="grid gap-4">
              {bookings.map((people) => {
                const first = people[0];
                return (
                  <li key={first.bookingNumber} className="grid gap-2 rounded-[20px] bg-paper-100/60 p-4">
                    <ul className="grid gap-1">
                      {people.map((p) => (
                        <li key={p.index} className="text-ink">
                          <span className="font-semibold">{p.name}</span>
                          <span className="text-ink-muted">
                            {[p.age && `${p.age}`, p.gender, p.photos === "yes" ? "photos okay" : p.photos === "no" ? "no photos" : "ask about photos"].filter(Boolean).map((x) => `, ${x}`).join("")}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-sm text-ink-muted">
                      {first.city} · {first.room === "single" ? "Single room" : "Twin share"} · {first.bookingNumber}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {first.leadPhone ? <a className={call} href={telOf(first.leadPhone)}>{first.leadName.split(/\s+/)[0]} {first.leadPhone}</a> : null}
                      {first.emergencyPhone ? (
                        <a className={call} href={telOf(first.emergencyPhone)}>
                          Emergency: {first.emergencyName || "contact"} {first.emergencyPhone}
                        </a>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {rooms.length > 0 ? (
            <section aria-labelledby="rooms-h" className="grid gap-3">
              <h2 id="rooms-h" className="h-block">Rooms</h2>
              <ol className="grid gap-1.5">
                {rooms.map((r) => (
                  <li key={r.room} className="text-ink">
                    <span className="tnum font-semibold">{r.room}.</span> {r.guests}
                    <span className="text-ink-muted">, {r.type.toLowerCase()}</span>
                  </li>
                ))}
              </ol>
              {rooms.some((r) => r.type === "Twin" && r.bookings.includes(",")) ? (
                <p className="text-[0.9375rem] text-ink-muted">Rooms pairing two separate bookings are a suggestion. Check with both guests before check-in.</p>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="sos-h" className="grid gap-3">
            <h2 id="sos-h" className="h-block">Emergency numbers in {local.country}</h2>
            <div className="flex flex-wrap gap-2">
              {local.lines.map((l) => (
                <a key={l.number} className={call} href={telOf(l.number)}>
                  {l.label} {l.number}
                </a>
              ))}
              <a className={call} href={telOf(us.e164)}>
                One X Destiny {us.display}
              </a>
            </div>
            <p className="text-[0.9375rem] text-ink-muted">
              Someone hurt or missing: call the local number, stay with the guest, then call the team. The team calls their emergency contact and the insurer.
            </p>
          </section>
        </div>
      </div>
    </section>
  );
}

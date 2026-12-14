"use client";

import Link from "next/link";
import { HouseIcon, type HouseIconName } from "@/components/ui/house-icons/HouseIcon";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { rupees } from "@/lib/format";
import { useSession } from "@/lib/scout-session";
import { bookingGroup, useBookings, useSignOut, useWallet } from "../data";
import { ACCOUNT_SECTIONS } from "../sections";
import { LinkRow, RowList, SectionTitle } from "../ui";

type PassHalf = { href: string; icon: HouseIconName; label: string; note: string };

/**
 * Trips and Saved as the two halves of one boarding pass: the account's one
 * travel flourish. A dotted tear line and two notches split it; nothing else
 * on the page is decorated.
 */
function TripPass({ halves }: { halves: [PassHalf, PassHalf] }) {
  return (
    <div className="relative">
      <div className="grid grid-cols-2 overflow-hidden rounded-3xl border border-paper-line bg-paper-0 shadow-sm">
        {halves.map((h) => (
          <Link
            key={h.href}
            href={h.href}
            className="flex min-h-32 flex-col justify-between gap-5 p-5 transition-colors hover:bg-paper-100/60 sm:p-6"
          >
            <HouseIcon name={h.icon} size={26} className="text-ink" />
            <span className="min-w-0">
              <span className="block font-semibold">{h.label}</span>
              <span className="mt-0.5 block truncate text-sm text-ink-muted">{h.note}</span>
            </span>
          </Link>
        ))}
      </div>
      {/* Tear line and the two notches sit over the seam and never take a click. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-5 left-1/2 w-1 -translate-x-1/2 bg-[radial-gradient(circle,var(--color-paper-line)_1.4px,transparent_1.6px)] bg-[length:4px_9px] bg-repeat-y"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-2.5 w-5 -translate-x-1/2 rounded-b-full border border-t-0 border-paper-line bg-paper-50"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 h-2.5 w-5 -translate-x-1/2 rounded-t-full border border-b-0 border-paper-line bg-paper-50"
      />
    </div>
  );
}

export function Overview() {
  const { me } = useSession();
  const { favourites } = useFavourites();
  const { data: bookings } = useBookings();
  const { data: wallet } = useWallet();
  const { signOut, signingOut } = useSignOut();

  if (!me) return null;

  const name = me.name?.trim() || me.email.split("@")[0];
  const upcoming = bookings?.filter((b) => bookingGroup(b) === "upcoming").length ?? 0;
  const isAdmin = me.role === "ADMIN" || me.role === "SUPER_ADMIN";
  const credit = wallet ? rupees(wallet.creditBalance) : undefined;
  const values: Record<string, string | undefined> = { "/account/wallet/": credit };

  const halves: [PassHalf, PassHalf] = [
    {
      href: "/account/trips/",
      icon: "ticket",
      label: "Trips",
      note: upcoming ? `${upcoming} upcoming` : "Your bookings",
    },
    {
      href: "/account/saved/",
      icon: "saved",
      label: "Saved",
      note: favourites.length ? `${favourites.length} saved` : "Your shortlist",
    },
  ];

  return (
    <div className="grid max-w-2xl gap-8">
      <h1 className="font-[family-name:var(--font-display)] text-[2rem] font-medium leading-tight">Account</h1>

      <div className="grid gap-3">
        <Link
          href="/account/profile/"
          className="flex items-center gap-4 rounded-3xl border border-paper-line bg-paper-0 p-5 shadow-sm transition-colors hover:bg-paper-100/60"
        >
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-night-900 text-xl font-bold text-ivory">
            {name[0].toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lg font-semibold">{name}</span>
            <span className="block truncate text-sm text-ink-muted">{me.email}</span>
          </span>
          <HouseIcon name="chevronRight" size={18} className="shrink-0 text-ink-muted" />
        </Link>

        <TripPass halves={halves} />
      </div>

      <section>
        <SectionTitle>Your details</SectionTitle>
        <RowList>
          {ACCOUNT_SECTIONS.slice(2).map((s) => (
            <LinkRow key={s.href} href={s.href} icon={s.icon} label={s.label} value={values[s.href]} />
          ))}
        </RowList>
      </section>

      <section>
        <SectionTitle>More</SectionTitle>
        <RowList>
          <LinkRow href="/" icon="compass" label="Explore trips" />
          <LinkRow href="/help/" icon="help" label="Help centre" />
          <LinkRow href="/policies/cancellation/" icon="document" label="Cancellation policy" />
          {isAdmin ? <LinkRow href="/admin/" icon="settings" label="Admin panel" /> : null}
        </RowList>
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className="mt-6 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-ink font-semibold disabled:opacity-50 sm:w-56"
        >
          <HouseIcon name="logout" size={18} />
          {signingOut ? "Logging out…" : "Log out"}
        </button>
        <p className="mt-6 flex gap-4 text-sm text-ink-muted">
          <Link href="/privacy/" className="underline">Privacy</Link>
          <Link href="/terms/" className="underline">Terms</Link>
        </p>
      </section>
    </div>
  );
}

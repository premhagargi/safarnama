"use client";

import Link from "next/link";
import { HouseIcon, type HouseIconName } from "@/components/ui/house-icons/HouseIcon";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { rupees } from "@/lib/format";
import { useSession } from "@/lib/scout-session";
import { bookingGroup, useBookings, useSignOut, useWallet } from "../data";
import { ACCOUNT_SECTIONS } from "../sections";
import { LinkRow, RowList, SectionTitle } from "../ui";

/** Trips and Saved, the two places people come here for, on one block of colour. */
function Shortcut({ href, icon, label, note }: { href: string; icon: HouseIconName; label: string; note: string }) {
  return (
    <Link href={href} className="group flex min-h-32 flex-col justify-between gap-5 p-5 sm:p-6">
      <HouseIcon name={icon} size={26} />
      <span className="min-w-0">
        <span className="block text-lg font-semibold underline-offset-4 group-hover:underline">{label}</span>
        <span className="mt-0.5 block text-base text-ink-soft">{note}</span>
      </span>
    </Link>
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

  return (
    <div className="grid max-w-2xl gap-10">
      <div>
        <h1 className="text-[clamp(1.875rem,8vw,2.75rem)] font-bold leading-[1.08] tracking-[-0.032em] text-ink text-balance">{name}</h1>
        <p className="mt-2 break-words text-base text-ink-soft">{me.email}</p>
      </div>

      <div className="grid grid-cols-2 overflow-hidden rounded-[1.75rem] bg-sky-soft text-ink">
        <Shortcut href="/account/trips/" icon="ticket" label="Trips" note={upcoming ? `${upcoming} upcoming` : "Your bookings"} />
        <Shortcut href="/account/saved/" icon="saved" label="Saved" note={favourites.length ? `${favourites.length} saved` : "Your shortlist"} />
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
          className="mt-6 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-paper-line text-base font-semibold transition-colors hover:border-ink disabled:opacity-50 sm:w-56"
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

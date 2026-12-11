"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { rupees } from "@/lib/format";
import { useSession } from "@/lib/scout-session";
import { bookingGroup, useBookings, useSignOut, useWallet } from "../data";
import { ACCOUNT_SECTIONS } from "../sections";
import { LinkRow, RowList, SectionTitle } from "../ui";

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

  const tiles: { href: string; icon: IconName; label: string; note: string }[] = [
    {
      href: "/account/trips/",
      icon: "calendar",
      label: "Trips",
      note: upcoming ? `${upcoming} upcoming` : "Your bookings",
    },
    {
      href: "/account/saved/",
      icon: "heart",
      label: "Saved",
      note: favourites.length ? `${favourites.length} saved` : "Your shortlist",
    },
  ];

  return (
    <div className="grid gap-8">
      <h1 className="font-[family-name:var(--font-display)] text-[2rem] font-medium leading-tight">Account</h1>

      <Link
        href="/account/profile/"
        className="flex items-center gap-4 rounded-3xl border border-paper-line bg-paper-0 p-5 shadow-sm"
      >
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-night-900 text-2xl font-bold text-ivory">
          {name[0].toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold">{name}</span>
          <span className="block truncate text-sm text-ink-muted">{me.email}</span>
        </span>
        <Icon name="chevron" size={18} className="-rotate-90 shrink-0 text-ink-muted" />
      </Link>

      {/* Phones: two big tiles, then plain rows. */}
      <div className="grid gap-8 lg:hidden">
        <div className="grid grid-cols-2 gap-3">
          {tiles.map((t) => (
            <Link key={t.href} href={t.href} className="grid gap-1 rounded-3xl border border-paper-line bg-paper-0 p-5 shadow-sm">
              <Icon name={t.icon} size={28} className="mb-3 text-crimson" />
              <span className="font-semibold">{t.label}</span>
              <span className="text-sm text-ink-muted">{t.note}</span>
            </Link>
          ))}
        </div>

        <section>
          <SectionTitle>Settings</SectionTitle>
          <RowList>
            {ACCOUNT_SECTIONS.slice(2).map((s) => (
              <LinkRow key={s.href} href={s.href} icon={s.icon} label={s.label} value={values[s.href]} />
            ))}
          </RowList>
        </section>
      </div>

      {/* Desktop: one card per section. */}
      <ul className="hidden gap-4 lg:grid lg:grid-cols-2 xl:grid-cols-3">
        {ACCOUNT_SECTIONS.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className="flex h-full min-h-40 flex-col justify-between gap-6 rounded-3xl border border-paper-line bg-paper-0 p-6 transition-shadow hover:shadow-md"
            >
              <Icon name={s.icon} size={28} className="text-crimson" />
              <span>
                <span className="block font-semibold">{s.label}</span>
                <span className="mt-1 block text-sm text-ink-muted">{values[s.href] ? `${values[s.href]} credit` : s.note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <section>
        <SectionTitle>More</SectionTitle>
        <RowList>
          <LinkRow href="/" icon="compass" label="Go to home page" />
          <LinkRow href="/help/" icon="alert" label="Help centre" />
          <LinkRow href="/policies/cancellation/" icon="file" label="Cancellation policy" />
          {isAdmin ? <LinkRow href="/admin/" icon="dashboard" label="Admin panel" /> : null}
        </RowList>
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className="mt-4 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-ink font-semibold disabled:opacity-50 lg:w-56"
        >
          <Icon name="logout" size={18} />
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

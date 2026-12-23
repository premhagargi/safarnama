"use client";

import Link from "next/link";
import { useState } from "react";
import { TripCard } from "@/components/trip/TripCard";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { allTrips } from "@/data/queries";
import { EmptyState, fieldClass, Loading, PageTitle } from "../ui";

function Note({ slug, name, note }: { slug: string; name: string; note: string | null }) {
  const { updateNote } = useFavourites();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (draft === null) {
    return (
      <button type="button" onClick={() => setDraft(note ?? "")} className="min-h-11 cursor-pointer text-left text-sm">
        {note ? <span className="text-ink-soft">{note} · </span> : null}
        <span className="font-semibold underline underline-offset-4">{note ? "Edit note" : "Add a note"}</span>
      </button>
    );
  }

  return (
    <form
      className="grid gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await updateNote(slug, draft);
          setDraft(null);
        } finally {
          setSaving(false);
        }
      }}
    >
      <input
        autoFocus
        aria-label={`Note for ${name}`}
        maxLength={200}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className={fieldClass}
      />
      <div className="flex gap-3">
        <button type="submit" disabled={saving} className="btn btn-crimson">
          {saving ? "Saving…" : "Save note"}
        </button>
        <button type="button" onClick={() => setDraft(null)} className="btn btn-ghost-paper">
          Cancel
        </button>
      </div>
    </form>
  );
}

export function Saved() {
  const { favourites, loading } = useFavourites();
  const entries = favourites.flatMap((fav) => {
    const trip = allTrips().find((t) => t.slug === fav.tripSlug);
    return trip ? [{ fav, trip }] : [];
  });

  return (
    <>
      <PageTitle title="Saved" />
      {loading && entries.length === 0 ? (
        <Loading />
      ) : entries.length === 0 ? (
        <EmptyState icon="saved" art="postcard" title="Nothing saved yet" text="Tap Save on any trip to keep it here and compare later.">
          <Link href="/tours/" className="btn btn-crimson">Browse tours</Link>
          <Link href="/vacations/" className="btn btn-ghost-paper">Browse vacations</Link>
        </EmptyState>
      ) : (
        // Removing a saved trip is the filled ribbon on its card.
        <ul className="grid gap-6 sm:grid-cols-2">
          {entries.map(({ fav, trip }) => (
            <li key={trip.slug} className="grid content-start gap-2">
              <TripCard trip={trip} />
              <Note slug={trip.slug} name={trip.name} note={fav.note} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

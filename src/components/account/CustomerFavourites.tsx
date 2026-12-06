"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { TripCard } from "@/components/trip/TripCard";
import { useFavourites } from "@/components/trip/FavouritesContext";
import { Spinner } from "@/components/ui/Spinner";
import { allTrips } from "@/data/queries";

export function CustomerFavourites() {
  const { favourites, loading, updateNote, removeFavourite } = useFavourites();
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState("");
  const [savingSlug, setSavingSlug] = useState<string | null>(null);

  const catalogBySlug = useMemo(() => {
    const map = new Map(allTrips().map((t) => [t.slug, t]));
    return map;
  }, []);

  const savedEntries = useMemo(() => {
    return favourites
      .map((f) => {
        const trip = catalogBySlug.get(f.tripSlug);
        return trip ? { fav: f, trip } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [favourites, catalogBySlug]);

  const startEdit = (slug: string, currentNote: string | null) => {
    setEditingSlug(slug);
    setDraftNote(currentNote ?? "");
  };

  const handleSaveNote = async (slug: string) => {
    setSavingSlug(slug);
    try {
      await updateNote(slug, draftNote);
      setEditingSlug(null);
    } finally {
      setSavingSlug(null);
    }
  };

  if (loading && savedEntries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-paper-line bg-paper-0 py-20">
        <Spinner size={24} className="text-crimson" />
        <p className="text-xs font-medium text-ink-muted">Loading your saved trips…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-paper-line pb-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-medium tracking-tight text-ink">
            Saved Trips &amp; Shortlist
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-ink-muted">
            Trips you&rsquo;ve hearted across ONE-X. Click any card to inspect dates, stays, and reserve.
          </p>
        </div>

        <Link href="/tours/" className="btn btn-crimson">
          Explore tours
        </Link>
      </div>

      {savedEntries.length === 0 ? (
        <div className="oxd-card">
          <div className="oxd-card__surface grid justify-items-start gap-4 border border-dashed border-paper-line p-8">
            <p className="t-title-l text-ink">No saved trips yet.</p>
            <p className="max-w-md text-sm text-ink-muted">
              Tap the heart icon on any tour or vacation card to keep a shortlist here for easy comparison.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/tours/" className="btn btn-crimson">
                Browse tours
              </Link>
              <Link href="/vacations/" className="btn btn-ghost-paper">
                Browse vacations
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {savedEntries.map(({ fav, trip }) => {
            const isEditing = editingSlug === fav.tripSlug;
            return (
              <div key={fav.tripSlug} className="flex flex-col gap-3">
                <TripCard trip={trip} />

                {/* Personal Note & Remove Controls (CRUD Update & Delete) */}
                <div className="rounded-2xl border border-paper-line bg-paper-0 px-4 py-3 text-xs">
                  {isEditing ? (
                    <div className="grid gap-2">
                      <label htmlFor={`fav-note-${fav.tripSlug}`} className="sr-only">
                        Personal note for {trip.name}
                      </label>
                      <input
                        id={`fav-note-${fav.tripSlug}`}
                        type="text"
                        maxLength={200}
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                        placeholder="Add a note (e.g. Feb batch with friends)…"
                        className="h-9 w-full rounded-xl border border-paper-line bg-paper-50 px-3 text-xs text-ink outline-none focus:border-crimson"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingSlug(null)}
                          className="rounded-full border border-paper-line px-3 py-1 font-medium text-ink-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={savingSlug === fav.tripSlug}
                          onClick={() => void handleSaveNote(fav.tripSlug)}
                          className="rounded-full bg-crimson px-3.5 py-1 font-semibold text-ivory hover:bg-crimson-deep disabled:opacity-60 cursor-pointer"
                        >
                          {savingSlug === fav.tripSlug ? "Saving…" : "Save note"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 truncate text-ink-soft">
                        {fav.note ? (
                          <span>
                            <strong className="font-semibold text-ink">Note:</strong> {fav.note}
                          </span>
                        ) : (
                          <span className="text-ink-muted">No personal note yet</span>
                        )}
                      </p>
                      <div className="flex shrink-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => startEdit(fav.tripSlug, fav.note)}
                          className="font-semibold text-ink underline underline-offset-4 hover:text-crimson cursor-pointer"
                        >
                          {fav.note ? "Edit note" : "Add note"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeFavourite(fav.tripSlug, trip.name)}
                          className="font-semibold text-crimson hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

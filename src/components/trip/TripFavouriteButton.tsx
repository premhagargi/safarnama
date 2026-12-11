"use client";

import { useFavourites } from "@/components/trip/FavouritesContext";
import { Icon } from "@/components/ui/Icon";

export function TripFavouriteButton({
  tripSlug,
  tripName,
  variant = "circle",
}: {
  tripSlug: string;
  tripName: string;
  variant?: "circle" | "pill" | "block";
}) {
  const { isFavourite, toggleFavourite } = useFavourites();
  const saved = isFavourite(tripSlug);

  return (
    <button
      type="button"
      onClick={() => void toggleFavourite(tripSlug, tripName)}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${tripName} from saved trips` : `Save ${tripName} to favourites`}
      className={
        variant === "circle"
          ? `grid h-10 w-10 place-items-center rounded-full shadow-md transition-all active:scale-95 cursor-pointer ${
              saved ? "bg-crimson text-ivory" : "bg-paper-0 text-ink"
            }`
          : `${variant === "block" ? "flex h-11 w-full justify-center" : "inline-flex h-9 px-3.5"} items-center gap-2 rounded-full border t-body-sm font-semibold transition-colors cursor-pointer ${
              saved
                ? "border-crimson bg-crimson text-ivory"
                : "border-paper-line bg-paper-0 text-ink hover:bg-paper-100"
            }`
      }
    >
      <Icon
        name="heart"
        size={variant === "circle" ? 18 : 15}
        strokeWidth={2}
        filled={saved}
      />
      {variant !== "circle" ? <span>{saved ? "Saved" : "Save"}</span> : null}
    </button>
  );
}

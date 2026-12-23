"use client";

import { useFavourites } from "@/components/trip/FavouritesContext";
import { HouseIcon } from "@/components/ui/house-icons/HouseIcon";

export function TripFavouriteButton({
  tripSlug,
  tripName,
  variant = "circle",
}: {
  tripSlug: string;
  tripName: string;
  variant?: "circle" | "bare" | "pill" | "block";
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
        variant === "bare"
          ? `grid h-11 w-11 cursor-pointer place-items-center rounded-full transition-colors hover:bg-paper-100 ${saved ? "text-crimson" : "text-ink"}`
          : variant === "circle"
          ? `grid h-11 w-11 place-items-center rounded-full transition-all active:scale-95 cursor-pointer ${
              saved ? "bg-crimson text-ivory" : "bg-paper-0 text-ink"
            }`
          : `${variant === "block" ? "flex h-12 w-full justify-center" : "inline-flex h-9 px-3.5"} items-center gap-2 rounded-full border text-base font-semibold transition-colors cursor-pointer ${
              saved
                ? "border-crimson bg-crimson text-ivory"
                : "border-transparent bg-paper-0 text-ink hover:bg-white"
            }`
      }
    >
      <HouseIcon name="saved" size={variant === "bare" ? 22 : variant === "circle" ? 18 : 16} filled={saved} />
      {variant !== "circle" && variant !== "bare" ? <span>{saved ? "Saved" : "Save"}</span> : null}
    </button>
  );
}

/** Hands the photo from the trip page to the gallery, so it grows from where it is. */
export interface PhotoFlight {
  slug: string;
  index: number;
  /** Height of the photo on the trip page. It is as wide as the screen. */
  hero: number;
}

let waiting: PhotoFlight | null = null;

export function liftPhoto(flight: PhotoFlight) {
  waiting = flight;
}

/** Reading doesn't take it: React may render the gallery more than once before showing it. */
export const flyingPhoto = (slug: string): PhotoFlight | null => (waiting?.slug === slug ? waiting : null);

export function landedPhoto() {
  waiting = null;
}

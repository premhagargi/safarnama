/**
 * Photos on the sign-in only, the same six the phone app shows. Striking
 * places, whether or not we go there, so none is named.
 * All from Unsplash, free for commercial use with no credit needed
 * (https://unsplash.com/license). Checked 28 December 2026.
 */
export interface SignInPhoto {
  /** The photo's name on images.unsplash.com. */
  id: string;
  /** Shows while the photo loads, from its own sky. */
  tone: string;
  /** The part to keep when the shape cuts some off. */
  at: string;
}

export const PHOTOS: readonly SignInPhoto[] = [
  { id: "1695415683093-ae5f213ea898", tone: "#3f7f97", at: "50% 60%" },
  { id: "1624253321171-1be53e12f5f4", tone: "#d79a7c", at: "50% 35%" },
  { id: "1593378026483-2a1fd46a35bd", tone: "#1c4f6b", at: "50% 75%" },
  { id: "1561956021-947f09ae0101", tone: "#4d7fc4", at: "50% 80%" },
  { id: "1554357475-accb8a88a330", tone: "#5a3423", at: "50% 40%" },
  { id: "1513883524931-aaab83bcb19b", tone: "#a9774c", at: "50% 60%" },
];

export const photoUrl = (id: string, width: number) => `https://images.unsplash.com/photo-${id}?fm=webp&q=70&w=${width}`;
export const photoSet = (id: string) => [640, 828, 1080].map((w) => `${photoUrl(id, w)} ${w}w`).join(", ");

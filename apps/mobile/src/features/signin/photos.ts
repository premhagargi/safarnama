/**
 * Photos on the sign-in page only: striking places, whether or not we go there.
 * All from Unsplash, free for commercial use with no credit needed
 * (https://unsplash.com/license). Checked 28 December 2026.
 */
export interface SignInPhoto {
  /** The photo's name on images.unsplash.com. */
  id: string;
  /** Shows while the photo loads, from its own sky. */
  tone: string;
  /** The part to keep when the phone's shape cuts some off. */
  at: { left: `${number}%`; top: `${number}%` };
  page: string;
  by: string;
}

export const PHOTOS: readonly SignInPhoto[] = [
  { id: "1695415683093-ae5f213ea898", tone: "#3f7f97", at: { left: "50%", top: "60%" }, page: "https://unsplash.com/photos/7ng3ISrlg1I", by: "Musa Ortaç" },
  { id: "1624253321171-1be53e12f5f4", tone: "#d79a7c", at: { left: "50%", top: "35%" }, page: "https://unsplash.com/photos/SlIl9eZjWUc", by: "Roméo A." },
  { id: "1593378026483-2a1fd46a35bd", tone: "#1c4f6b", at: { left: "50%", top: "75%" }, page: "https://unsplash.com/photos/x3WQMj5QkEE", by: "Johny Goerend" },
  { id: "1561956021-947f09ae0101", tone: "#4d7fc4", at: { left: "50%", top: "80%" }, page: "https://unsplash.com/photos/z0L0mo__9bg", by: "Jordan Steranka" },
  { id: "1554357475-accb8a88a330", tone: "#5a3423", at: { left: "50%", top: "40%" }, page: "https://unsplash.com/photos/Ivwyqtw3PzU", by: "Spencer Davis" },
  { id: "1513883524931-aaab83bcb19b", tone: "#a9774c", at: { left: "50%", top: "60%" }, page: "https://unsplash.com/photos/36K5WckeU3o", by: "Robert Bye" },
];

/** Only as many pixels as this phone shows, in two steps so photos already on the phone get used again. */
export const signInPhoto = (id: string, width: number, scale: number) => `https://images.unsplash.com/photo-${id}?fm=webp&q=70&w=${width * Math.min(scale, 2.5) > 860 ? 1080 : 828}`;

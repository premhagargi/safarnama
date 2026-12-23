/** One piece of text the phone found. Corners run clockwise from the text's own top left, in frame pixels. */
export type TextLine = { text: string; box: [number, number, number, number, number, number, number, number] };

/**
 * Light and sharpness, measured on a coarse grid laid over the frame, row by row.
 * mean: average brightness, 0 to 255.
 * hot: share of pixels burnt out to white, 0 to 1.
 * near and wide: average squared brightness change across 1 pixel and across 4. For a crisp edge their ratio
 * is 1 to 4; the softer the edge, the closer it gets to 1 to 16. Contrast cancels out.
 */
export type LightGrid = { cols: number; rows: number; mean: number[]; hot: number[]; near: number[]; wide: number[] };

/** What the camera sends for each frame it looks at. No picture crosses over, only this. */
export type Frame = { at: number; width: number; height: number; lines: TextLine[]; grid: LightGrid; /** Brightness of the scene in stops (EV at ISO 100), when the camera tells. Auto exposure hides darkness from the picture itself. */ stops?: number; /** Quarter turn the reader tried on this frame, in degrees. Boxes are always given as if it hadn't. */ turn?: number; /** The lines were read on an earlier frame. Light is fresh, but this is no new proof of what the passport says. */ repeat?: boolean };

export type Point = { x: number; y: number };
export type Quad = [Point, Point, Point, Point];

export type Field = "surname" | "givenNames" | "number" | "nationality" | "dob" | "sex" | "expiresOn" | "issuedOn";

/** Details as the guest will see them. Dates are YYYY-MM-DD, or "" when the passport doesn't say. */
export type PassportDetails = {
  surname: string;
  givenNames: string;
  number: string;
  /** Three-letter code from the passport, such as IND, or D for Germany. */
  nationality: string;
  issuer: string;
  dob: string;
  sex: "F" | "M" | "X";
  expiresOn: string;
  issuedOn: string;
};

/** What a scan hands over. Nothing is saved: the app decides after the guest has checked it. */
export type ScanDraft = {
  details: PassportDetails;
  /** Fields the guest has to answer for one by one, because nothing on the passport proves them. */
  confirm: Field[];
  /** Fields that couldn't be read at all. The guest types these. */
  missing: Field[];
  notes: ("name-cut" | "single-name" | "partial-dob" | "longer-number")[];
};

/** Problems in the order they win. Only the first one present is ever shown. */
export const PROBLEMS = ["not-passport", "aadhaar", "wrong-page", "dark", "cut-off", "far", "covered", "glare", "tilted", "blurry"] as const;
export type Problem = (typeof PROBLEMS)[number];

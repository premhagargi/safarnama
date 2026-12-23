/**
 * Picks a zoom so the page fills the frame while the phone is held where arms
 * are comfortable and the lens can focus. Without it, a wide phone lens wants
 * to be about 14 cm from a passport, which is too close for many to focus.
 */
export type Lens = {
  /** Field of view across the frame's short side, in degrees, before zoom. */
  fieldOfView: number;
  /** Nearest distance the lens can focus, in millimetres. 0 when the phone doesn't say. */
  nearest: number;
  maxZoom: number;
};
export const COMFORT = { from: 220, ideal: 240, to: 320 };
const PAGE_WIDTH = 125;
/** Share of the frame's width the page should fill. */
export const FILL = 0.86;

export function planZoom(lens: Lens): { zoom: number; distance: number } {
  const half = Math.tan((lens.fieldOfView * Math.PI) / 360);
  const need = PAGE_WIDTH / FILL;
  const want = Math.min(COMFORT.to, Math.max(COMFORT.ideal, lens.nearest * 1.15));
  const zoom = Math.max(1, Math.min(lens.maxZoom, (2 * want * half) / need));
  return { zoom: Math.round(zoom * 100) / 100, distance: Math.round((need * zoom) / (2 * half)) };
}

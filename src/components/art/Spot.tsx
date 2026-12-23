import { SPOTS, type SpotName } from "./spots";

/**
 * A hand-drawn spot picture for a moment on the site: an empty list, a thank-you,
 * a page that can't be found. The viewBox holds its shape, so the space is kept
 * before it paints. Decorative: the words beside it carry the meaning.
 */
export function Spot({ name, className = "", float = false }: { name: SpotName; className?: string; float?: boolean }) {
  const art = SPOTS[name];
  return (
    <svg
      viewBox={art.viewBox}
      width={400}
      height={320}
      aria-hidden="true"
      focusable="false"
      className={`h-auto w-full ${float ? "oxd-float" : ""} ${className}`}
      // Our own static artwork, generated at build time; no user input reaches it.
      dangerouslySetInnerHTML={{ __html: art.body }}
    />
  );
}

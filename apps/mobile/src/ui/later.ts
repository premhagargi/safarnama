import { useEffect, useState } from "react";

/**
 * Builds a long page a part at a time. Gives how many parts to draw: `first` at once, then one
 * more every other frame until `all`, so a tap or a move is never kept waiting by what is still
 * off the screen. `go` holds the later parts back, until a page has finished arriving for instance.
 * A list that shrinks and grows again, as a search is typed and cleared, comes back the same way.
 */
export function useParts(all: number, first = 1, go = true): number {
  const [shown, setShown] = useState(first);
  if (shown > Math.max(all, first)) setShown(Math.max(all, first));
  useEffect(() => {
    if (!go || shown >= all) return;
    let second = 0;
    const next = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setShown((n) => n + 1));
    });
    return () => {
      cancelAnimationFrame(next);
      cancelAnimationFrame(second);
    };
  }, [all, go, shown]);
  return Math.min(shown, all);
}

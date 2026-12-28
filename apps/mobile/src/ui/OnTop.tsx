import type { ReactNode } from "react";

/** Over every screen. On Android and in a browser, coming last is enough. iPhone needs a window of its own: see OnTop.ios.tsx. */
export function OnTop({ children }: { children: ReactNode }) {
  return children;
}

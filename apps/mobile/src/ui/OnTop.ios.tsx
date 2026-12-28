import type { ReactNode } from "react";
import { FullWindowOverlay } from "react-native-screens";

/** iPhone shows our see-through screens above the app's own window, so anything that must stay on top goes in one above that. Taps beside it pass through. */
export function OnTop({ children }: { children: ReactNode }) {
  return <FullWindowOverlay>{children}</FullWindowOverlay>;
}

import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** True when the guest has asked their phone for less movement. */
export function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setStill);
    return () => sub.remove();
  }, []);
  return still;
}

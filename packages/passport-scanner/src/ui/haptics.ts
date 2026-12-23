import * as Haptics from "expo-haptics";

/**
 * A light tick once the picture is taken, and a soft double tap when details are kept. iPhones stay silent while
 * the camera is running, so nothing here is needed to understand the screen.
 */
export function tap(kind: "caught" | "kept" | "fix") {
  const play =
    kind === "caught" ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light) : Haptics.notificationAsync(kind === "kept" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  play.catch(() => undefined);
}

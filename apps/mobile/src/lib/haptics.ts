/**
 * What the phone's buzz means here. A buzz always comes with something to see,
 * so nothing is lost with haptics off. Scrolling and ordinary taps stay silent.
 *
 *   tick   a choice changed: a date, a number of travellers, a saved trip
 *   done   something is settled: seats confirmed, signed in
 *   fix    something needs putting right before going on
 */
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const quietly = (run: () => Promise<void>) => {
  if (Platform.OS === "web") return;
  run().catch(() => {
    /* No motor, or haptics are off. */
  });
};

export const haptic = {
  tick: () =>
    quietly(() =>
      Platform.OS === "android" ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick) : Haptics.selectionAsync()
    ),
  done: () =>
    quietly(() =>
      Platform.OS === "android" ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm) : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    ),
  fix: () =>
    quietly(() =>
      Platform.OS === "android" ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject) : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
    ),
};

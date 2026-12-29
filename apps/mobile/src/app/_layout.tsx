import { Anton_400Regular } from "@expo-google-fonts/anton/400Regular";
import { DMSans_300Light } from "@expo-google-fonts/dm-sans/300Light";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFonts } from "expo-font";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useNotifications } from "~/features/notify/notify";
import { WindowHost } from "~/features/window/WindowHost";
import { withGuest } from "~/features/signin/ask";
import { welcomedStore } from "~/lib/prefs";
import { persistOptions, queryClient } from "~/lib/query";
import { report } from "~/lib/report";
import { sessionEndedSeen, useSessionEnded } from "~/lib/session";
import { color } from "~/theme/tokens";
import { OnTop } from "~/ui/OnTop";
import { OfflineNote } from "~/ui/Offline";
import { Trouble } from "~/ui/States";
import { ToastHost } from "~/ui/toast";

void SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Screens above the tabs are see-through and don't animate by themselves:
 * the one below stays in view while shared parts move (see morph/source.tsx)
 * or a sheet slides over it.
 */
const over = { presentation: "transparentModal", animation: "none", contentStyle: { backgroundColor: "transparent" } } as const;

const OVER = ["trip/[slug]", "gallery/[slug]", "place/[slug]", "story/[slug]", "city", "sign-in", "seats/[slug]", "day/[slug]", "booked/[number]", "cancel/[number]", "edit/[field]", "reveal/[id]", "sure", "invite", "trip-news", "choose", "filter/[kind]", "menu", "note/[slug]", "member"] as const;

/** iPhone can't push an ordinary screen over a see-through one: left alone it becomes a half-height card. This keeps it a full screen. */
function onTopOfOne(routes: readonly { key: string; name: string }[], key: string): boolean {
  if (Platform.OS !== "ios") return false;
  const at = routes.findIndex((r) => r.key === key);
  return routes.slice(0, Math.max(at, 0)).some((r) => (OVER as readonly string[]).includes(r.name));
}

export const unstable_settings = { anchor: "(tabs)" };

export default function RootLayout() {
  const [loaded, failed] = useFonts({ Anton_400Regular, DMSans_300Light, DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold });
  const [settled, setSettled] = useState(false);
  useEffect(() => void welcomedStore.ready.then(() => setSettled(true)), []);
  const drawn = (loaded || failed !== null) && settled;

  useEffect(() => {
    if (failed) report(failed, { where: "fonts" });
    if (drawn) SplashScreen.hide();
  }, [drawn, failed]);

  if (!drawn) return null;
  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            {/* Android's own open animation is a slow zoom that reads as lag after a tap; its quick slide answers at once. */}
            <Stack screenOptions={({ navigation, route }) => ({ headerShown: false, contentStyle: { backgroundColor: color.surface }, ...(Platform.OS === "android" ? { animation: "ios_from_right" as const } : null), ...(onTopOfOne(navigation.getState().routes, route?.key ?? "") ? { presentation: "fullScreenModal" as const } : null) })}>
              <Stack.Screen name="(tabs)" />
              {OVER.map((name) => (
                <Stack.Screen key={name} name={name} options={over} />
              ))}
              <Stack.Screen name="search" options={{ animation: "fade" }} />
              <Stack.Screen name="welcome" options={{ animation: "fade", gestureEnabled: false }} />
            </Stack>
            <Notifications />
            <SessionEnded />
            <OnTop>
              <OfflineNote />
              <ToastHost />
            </OnTop>
            <WindowHost />
          </PersistQueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Inside the query provider, because it reads the guest's bookings. */
function Notifications() {
  const welcomed = welcomedStore.useValue();
  useNotifications(welcomed);
  return null;
}

/** The site ended the session: ask once to sign in again, over the screen they were on. */
function SessionEnded() {
  const ended = useSessionEnded();
  useEffect(() => {
    if (!ended) return;
    // After the screen that noticed has drawn its signed-out state, so the sheet opens over it.
    const frame = requestAnimationFrame(() => {
      sessionEndedSeen();
      withGuest("again");
    });
    return () => cancelAnimationFrame(frame);
  }, [ended]);
  return null;
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => report(error, { where: "screen" }), [error]);
  return (
    <View style={[styles.fill, styles.page]}>
      <Trouble title="This screen stopped working." text="Your bookings are safe. Try it again, and if it keeps happening, call us." onRetry={() => void retry()} network={false} />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, page: { backgroundColor: color.surface, justifyContent: "center" } });

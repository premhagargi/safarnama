import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFonts } from "expo-font";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useNotifications } from "~/features/notify/notify";
import { withGuest } from "~/features/signin/ask";
import { welcomedStore } from "~/lib/prefs";
import { persistOptions, queryClient } from "~/lib/query";
import { report } from "~/lib/report";
import { sessionEndedSeen, useSessionEnded } from "~/lib/session";
import { color } from "~/theme/tokens";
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

export const unstable_settings = { anchor: "(tabs)" };

export default function RootLayout() {
  const [loaded, failed] = useFonts({ DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold });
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
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.surface } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="trip/[slug]" options={over} />
              <Stack.Screen name="gallery/[slug]" options={over} />
              <Stack.Screen name="city" options={over} />
              <Stack.Screen name="sign-in" options={over} />
              <Stack.Screen name="seats/[slug]" options={over} />
              <Stack.Screen name="booked/[number]" options={over} />
              <Stack.Screen name="cancel/[number]" options={over} />
              <Stack.Screen name="edit/[field]" options={over} />
              <Stack.Screen name="reveal/[id]" options={over} />
              <Stack.Screen name="sure" options={over} />
              <Stack.Screen name="invite" options={over} />
              <Stack.Screen name="trip-news" options={over} />
              <Stack.Screen name="search" options={{ animation: "fade" }} />
              <Stack.Screen name="welcome" options={{ animation: "fade", gestureEnabled: false }} />
            </Stack>
            <Notifications />
            <SessionEnded />
            <OfflineNote />
            <ToastHost />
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

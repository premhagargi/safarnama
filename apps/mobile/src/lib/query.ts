import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { QueryClient, focusManager, onlineManager } from "@tanstack/react-query";
import * as Network from "expo-network";
import { AppState, Platform } from "react-native";
import { ApiError } from "./api";

const DAY = 86_400_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 30 * DAY,
      retry: (count, error) => count < 2 && error instanceof ApiError && error.retryable && !error.offline,
      retryDelay: (n) => Math.min(800 * 2 ** n, 5000),
    },
    // With no signal a tap must say so at once, not wait behind a spinner for a signal.
    mutations: { retry: false, networkMode: "always" },
  },
});

export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: "oxd.cache", throttleTime: 1500 });

/** Kept on the phone so the app opens with no signal. Only queries that ask for it: see `meta`. */
export const persistOptions = {
  persister,
  maxAge: 30 * DAY,
  buster: "1",
  dehydrateOptions: {
    shouldDehydrateQuery: (q: { meta?: Record<string, unknown>; state: { status: string } }) => q.meta?.keep === true && q.state.status === "success",
  },
};

/** A drop shorter than this is a phone switching apps or networks, not a lost signal. */
const STEADY_MS = 2500;

if (Platform.OS !== "web") {
  onlineManager.setEventListener((setOnline) => {
    let active = AppState.currentState === "active";
    let pending: ReturnType<typeof setTimeout> | null = null;
    const settle = () => {
      if (pending) clearTimeout(pending);
      pending = null;
    };
    const report = (on: boolean) => {
      settle();
      if (on) return setOnline(true);
      pending = setTimeout(() => {
        pending = null;
        if (active) setOnline(false);
      }, STEADY_MS);
    };
    const ask = (first = false) =>
      Network.getNetworkStateAsync()
        .then((s) => {
          const on = s.isConnected !== false;
          // Opened with no signal at all: say so at once.
          if (first && !on) return setOnline(false);
          report(on);
        })
        .catch(() => {
          /* Unknown: stay with "online", and let a failed call say otherwise. */
        });
    // Android reports the network as gone while the app is in the background, so only an app in front is listened to.
    const net = Network.addNetworkStateListener((s) => {
      if (active) report(s.isConnected !== false);
    });
    const app = AppState.addEventListener("change", (s) => {
      active = s === "active";
      if (active) void ask();
      else settle();
    });
    // The listener only hears changes. An app opened with no signal has to ask once.
    void ask(true);
    return () => {
      settle();
      net.remove();
      app.remove();
    };
  });
  AppState.addEventListener("change", (s) => focusManager.setFocused(s === "active"));
}

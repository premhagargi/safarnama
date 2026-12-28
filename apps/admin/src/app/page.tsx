import { Redirect, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NAV_ITEMS } from "@/components/admin/shell/nav";
import { js, parseMessage } from "~/lib/bridge";
import { useStore } from "~/lib/store";
import { CrmView, type CrmViewHandle } from "~/ui/CrmView";
import { IconButton, TopBar } from "~/ui/TopBar";
import { usePalette } from "~/ui/theme";

/** Any CRM page opened from All pages, with its own back button. */
export default function Page() {
  const { path } = useLocalSearchParams<{ path?: string }>();
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const generation = useStore((s) => s.generation);
  const session = useStore((s) => s.session);
  const view = useRef<CrmViewHandle>(null);
  const start = path && path.startsWith("/admin") ? path : "/admin/dashboard";
  const [title, setTitle] = useState(NAV_ITEMS.find((i) => i.href === start)?.label ?? "One X Destiny");
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => view.current?.goBack() ?? false);
      return () => sub.remove();
    }, [])
  );

  if (session.state === "out") return <Redirect href="/sign-in" />;

  return (
    <View style={[styles.fill, { backgroundColor: p.canvas }]}>
      <TopBar
        title={title === "Settings" ? "CRM settings" : title}
        onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        right={
          <>
            <IconButton icon="search" label="Search or jump to" onPress={() => view.current?.inject(js.openSearch)} />
            <IconButton
              icon="refresh"
              label="Refresh this page"
              busy={refreshing}
              onPress={() => {
                setRefreshing(true);
                view.current?.inject(js.refresh);
                setTimeout(() => setRefreshing(false), 8000);
              }}
            />
          </>
        }
      />
      <CrmView
        key={generation}
        ref={view}
        path={start}
        bottomInset={insets.bottom + 24}
        onPageMessage={(raw) => {
          const m = parseMessage(raw);
          if (m?.type === "route") setTitle(m.title);
          if (m?.type === "refreshed") setRefreshing(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

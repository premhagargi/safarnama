import { Redirect, router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, StyleSheet, View } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { js, parseMessage } from "~/lib/bridge";
import { useStore } from "~/lib/store";
import { TabBar, barRoom } from "~/features/TabBar";
import { CrmView, type CrmViewHandle } from "~/ui/CrmView";
import { IconButton, TopBar } from "~/ui/TopBar";
import { usePalette } from "~/ui/theme";

/**
 * The main screen: the four pages in the bar, each kept loaded once opened, so
 * switching back is instant and keeps its place. More opens every other page.
 */
export default function Home() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const bar = useStore((s) => s.bar);
  const session = useStore((s) => s.session);
  const counts = useStore((s) => s.counts);
  const generation = useStore((s) => s.generation);
  // Which kept-open pages have a sheet or dialog up. Only the page on screen moves the bar:
  // a drawer left open on a page in the background used to hide the bar on every other page.
  const [covered, setCovered] = useState<Record<string, boolean>>({});
  const [chosen, setActive] = useState(bar[0]);
  // The page shown, even when Settings just took it out of the bar.
  const active = bar.includes(chosen) ? chosen : bar[0];
  // Pages opened under this session; a new sign-in starts from the current page alone.
  const [openedState, setOpenedState] = useState<{ generation: number; list: string[] }>({ generation, list: [bar[0]] });
  const baseList = openedState.generation === generation ? openedState.list : [];
  const opened = baseList.includes(active) ? baseList : [...baseList, active];
  const setOpened = (update: (list: string[]) => string[]) => setOpenedState({ generation, list: update(opened) });
  const [refreshing, setRefreshing] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  // If the CRM can't be reached, the page shows why; the splash shouldn't hide that for long.
  const [waitedLong, setWaitedLong] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaitedLong(true), 8000);
    return () => clearTimeout(t);
  }, []);
  const views = useRef<Record<string, CrmViewHandle | null>>({});

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboard(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (views.current[active]?.goBack()) return true;
        if (active !== bar[0]) {
          setActive(bar[0]);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [active, bar])
  );

  const select = (href: string) => {
    if (href === active) {
      // Tapping the page you're on takes it back to the top.
      views.current[href]?.inject("window.scrollTo({top:0,behavior:'smooth'});true;");
      return;
    }
    setOpened((o) => (o.includes(href) ? o : [...o, href]));
    setActive(href);
  };

  if (session.state === "out") return <Redirect href="/sign-in" />;

  const room = barRoom(insets.bottom);

  return (
    <View style={[styles.fill, { backgroundColor: p.canvas }]}>
      <TopBar
        right={
          <>
            <IconButton icon="search" label="Search or jump to" onPress={() => views.current[active]?.inject(js.openSearch)} />
            <IconButton
              icon="refresh"
              label="Refresh this page"
              busy={refreshing}
              onPress={() => {
                setRefreshing(true);
                views.current[active]?.inject(js.refresh);
                setTimeout(() => setRefreshing(false), 8000);
              }}
            />
          </>
        }
      />
      <View style={styles.fill}>
        {opened.map((href) => (
          <View
            key={`${generation}:${href}`}
            style={[StyleSheet.absoluteFill, href === active ? styles.shown : styles.hidden]}
            pointerEvents={href === active ? "auto" : "none"}
          >
            <CrmView
              ref={(v) => {
                views.current[href] = v;
              }}
              path={href}
              bottomInset={room}
              onPageMessage={(raw) => {
                const m = parseMessage(raw);
                if (m?.type === "refreshed") setRefreshing(false);
                if (m?.type === "overlay") setCovered((c) => (Boolean(c[href]) === m.open ? c : { ...c, [href]: m.open }));
              }}
              // A page that reloads starts with nothing open.
              onLoadStart={() => setCovered((c) => (c[href] ? { ...c, [href]: false } : c))}
            />
          </View>
        ))}
      </View>
      <TabBar
        tabs={bar}
        active={active}
        counts={counts}
        hidden={Boolean(covered[active]) || keyboard}
        onSelect={select}
        onMore={() => router.push("/more")}
      />
      {session.state === "unknown" && !waitedLong && (
        <Animated.View exiting={FadeOut.duration(220)} style={[StyleSheet.absoluteFill, styles.splash]}>
          <Image source={require("../../assets/logo-light.png")} style={styles.splashLogo} contentFit="contain" />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shown: { opacity: 1, zIndex: 1 },
  hidden: { opacity: 0, zIndex: 0 },
  splash: { backgroundColor: "#27262d", alignItems: "center", justifyContent: "center", zIndex: 10 },
  splashLogo: { width: 200, height: 55 },
});

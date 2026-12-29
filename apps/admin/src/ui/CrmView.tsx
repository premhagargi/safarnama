import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewNavigation, type WebViewProps } from "react-native-webview";
import type { ComponentType, Ref } from "react";
import { APP_UA, CRM_ORIGIN, crmPageUrl } from "~/lib/config";
import { js } from "~/lib/bridge";
import { handleMessage } from "~/lib/messages";
import { useStore } from "~/lib/store";
import { font, usePalette } from "~/ui/theme";

type WebViewHandle = { injectJavaScript: (code: string) => void; goBack: () => void; reload: () => void };
// The package's class type resolves its props to `never` with current TypeScript; the component itself is fine.
const WebView = RNWebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

export type CrmViewHandle = {
  inject: (code: string) => void;
  goBack: () => boolean;
  reload: () => void;
};

type Props = {
  path: string;
  /** Room the floating bar takes at the bottom, so the page's last row can scroll clear of it. */
  bottomInset: number;
  /** Hidden helper views (sign-in, sign-out) don't show a loading state. */
  helper?: boolean;
  onPageMessage?: (raw: string) => void;
  /** The page started loading again, so nothing on it is open any more. */
  onLoadStart?: () => void;
};

/** One CRM page, shown inside the app with the CRM's own session. */
export const CrmView = forwardRef<CrmViewHandle, Props>(function CrmView({ path, bottomInset, helper, onPageMessage, onLoadStart }, ref) {
  const web = useRef<WebViewHandle>(null);
  const canGoBack = useRef(false);
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  const p = usePalette();

  useImperativeHandle(ref, () => ({
    inject: (code) => web.current?.injectJavaScript(code),
    goBack: () => {
      if (!canGoBack.current) return false;
      web.current?.goBack();
      return true;
    },
    reload: () => {
      setPhase("loading");
      web.current?.reload();
    },
  }));

  // Light or dark picked in App settings: this page follows.
  const themeRequest = useStore((s) => s.themeRequest);
  useEffect(() => {
    if (themeRequest) web.current?.injectJavaScript(js.setTheme(themeRequest.theme));
  }, [themeRequest]);

  const allow = useCallback((req: WebViewNavigation) => {
    const url = req.url;
    if (url.startsWith(CRM_ORIGIN) || url.startsWith("about:") || url.startsWith("blob:") || url.startsWith("data:")) return true;
    void Linking.openURL(url).catch(() => {});
    return false;
  }, []);

  return (
    <View style={[styles.fill, { backgroundColor: p.canvas }]}>
      <WebView
        ref={web}
        source={{ uri: crmPageUrl(path) }}
        applicationNameForUserAgent={APP_UA}
        injectedJavaScriptBeforeContentLoaded={js.boot(bottomInset)}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={allow}
        onNavigationStateChange={(s: WebViewNavigation) => {
          canGoBack.current = s.canGoBack;
        }}
        onMessage={(e: WebViewMessageEvent) => {
          handleMessage(e.nativeEvent.data);
          onPageMessage?.(e.nativeEvent.data);
        }}
        onLoadStart={onLoadStart}
        onLoadEnd={() => setPhase((ph) => (ph === "failed" ? ph : "ready"))}
        onError={() => setPhase("failed")}
        onContentProcessDidTerminate={() => web.current?.reload()}
        onRenderProcessGone={() => web.current?.reload()}
        pullToRefreshEnabled={Platform.OS === "ios"}
        allowsBackForwardNavigationGestures
        textZoom={100}
        overScrollMode="never"
        style={[styles.fill, { backgroundColor: p.canvas }]}
        containerStyle={{ backgroundColor: p.canvas }}
        webviewDebuggingEnabled={__DEV__}
      />
      {!helper && phase !== "ready" && (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: p.canvas }]}>
          {phase === "loading" ? (
            <ActivityIndicator color={p.accent} />
          ) : (
            <View style={styles.center}>
              <Text style={[styles.title, { color: p.ink }]}>We couldn’t reach the CRM</Text>
              <Text style={[styles.body, { color: p.muted }]}>Check your connection, then try again.</Text>
              <Pressable
                onPress={() => {
                  setPhase("loading");
                  web.current?.reload();
                }}
                style={({ pressed }) => [styles.retry, { borderColor: p.line, backgroundColor: p.surface, opacity: pressed ? 0.7 : 1 }]}
              >
                <Text style={[styles.retryText, { color: p.ink }]}>Try again</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontFamily: font.semibold, fontSize: 16 },
  body: { fontFamily: font.regular, fontSize: 14, marginTop: 6, textAlign: "center" },
  retry: { marginTop: 16, height: 44, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1, justifyContent: "center" },
  retryText: { fontFamily: font.medium, fontSize: 14 },
});

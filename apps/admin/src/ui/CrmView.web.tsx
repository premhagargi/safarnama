import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { crmPageUrl } from "~/lib/config";
import { handleMessage } from "~/lib/messages";
import { usePalette } from "~/ui/theme";
import type { CrmViewHandle } from "./CrmView";

export type { CrmViewHandle };

type Props = { path: string; bottomInset: number; helper?: boolean; onPageMessage?: (raw: string) => void };

/**
 * Browser preview of the app: the CRM page in a frame on the same address.
 * The page finds it is inside the app from ?oxd-app=1.
 */
export const CrmView = forwardRef<CrmViewHandle, Props>(function CrmView({ path, bottomInset, helper, onPageMessage }, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [ready, setReady] = useState(false);
  const p = usePalette();
  const onMsg = useRef(onPageMessage);
  onMsg.current = onPageMessage;

  useImperativeHandle(ref, () => ({
    inject: (code) => {
      const w = frame.current?.contentWindow as (Window & { eval: (c: string) => unknown }) | null | undefined;
      try {
        w?.eval(code);
      } catch {
        /* the page is between loads */
      }
    },
    goBack: () => {
      const w = frame.current?.contentWindow;
      if (!w || w.history.length <= 1) return false;
      w.history.back();
      return true;
    },
    reload: () => frame.current?.contentWindow?.location.reload(),
  }));

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      handleMessage(e.data);
      onMsg.current?.(e.data);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, []);

  const url = crmPageUrl(path);
  const src = `${url}${url.includes("?") ? "&" : "?"}oxd-app=1`;

  return (
    <View style={[styles.fill, { backgroundColor: p.canvas }]}>
      <iframe
        ref={frame}
        src={src}
        title="CRM page"
        onLoad={() => {
          const doc = frame.current?.contentDocument;
          doc?.documentElement.style.setProperty("--oxd-app-bottom", `${bottomInset}px`);
          setReady(true);
        }}
        style={{ border: 0, width: "100%", height: "100%", background: p.canvas, display: "block" }}
      />
      {!helper && !ready && (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: p.canvas }]}>
          <ActivityIndicator color={p.accent} />
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center" },
});

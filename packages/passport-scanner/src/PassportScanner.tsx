/** The camera screen: finds the page, says what to change, and takes the picture itself. */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Hint, Quad, View as FrameView } from "./core";
import { FILL } from "./core";
import * as copy from "./copy";
import { PassportCamera, type CameraHandle } from "./native";
import { useScan, type ScanResult, type Stage } from "./useScan";
import { PageFrame, type PageFrameHandle } from "./ui/PageFrame";
import { Icon, type IconName } from "./ui/Icon";
import { CURVE, Panel, PillButton, RoundButton, Words } from "./ui/parts";
import { defaultTheme, type ScannerTheme } from "./ui/theme";
import { useStill } from "./ui/useStill";
import { tap } from "./ui/haptics";

export type PassportScannerProps = {
  /** First name of the traveller whose passport this is. */
  traveller?: string;
  /** YYYY-MM-DD where the guest is. */
  today: string;
  onDone(result: ScanResult, worn: boolean): void;
  onType(): void;
  onUpload?(): void;
  onClose(): void;
  theme?: Partial<ScannerTheme>;
};

/** How long "Got it" stays before moving on. Long enough to read, and to put the passport down. */
const GOT_MS = 1700;
const PAGE_RATIO = 88 / 125;

export function PassportScanner({ traveller, today, onDone, onType, onUpload, onClose, theme }: PassportScannerProps) {
  const t = useMemo(() => ({ ...defaultTheme, ...theme }), [theme]);
  const { width, height, fontScale } = useWindowDimensions();
  const edge = useSafeAreaInsets();
  const still = useStill();
  const [torch, setTorch] = useState(false);
  const camera = useRef<CameraHandle>(null);
  const corners = useRef<PageFrameHandle>(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const [footHeight, setFootHeight] = useState(0);

  // The camera's picture is 3 wide by 4 tall and always shown at full width, so nothing at the sides is lost.
  const whole = (width * 4) / 3;
  const top = Math.max(0, panelHeight - CURVE);
  const shown = Math.max(180, Math.min(whole, height - top - footHeight));
  const hidden = (whole - shown) / 2;
  const curve = panelHeight ? CURVE : 0;
  const view = useMemo<FrameView>(() => ({ left: 0, right: 1, top: (hidden + curve * 0.5) / whole, bottom: 1 - hidden / whole }), [curve, hidden, whole]);
  const rest = useMemo(() => {
    const w = width * FILL, h = w * PAGE_RATIO, x = (width - w) / 2, y = (shown + curve - h) / 2;
    return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }] as Quad;
  }, [curve, shown, width]);

  const onQuad = useCallback((q: Quad | null) => corners.current?.follow(q), []);
  const scan = useScan({ camera, view, today, onQuad });
  const { stage } = scan;
  const say = words(stage, traveller);
  const mood = stage.name === "got" ? "done" : (stage.name === "looking" && (stage.hint || stage.missed)) || stage.name === "fault" ? "help" : "calm";

  useEffect(() => {
    if (stage.name !== "got") return;
    tap("caught");
    const timer = setTimeout(() => onDone(stage.result, stage.worn), GOT_MS);
    return () => clearTimeout(timer);
  }, [stage, onDone]);

  useEffect(() => {
    if (scan.access === "granted") AccessibilityInfo.announceForAccessibility(`${say.title} ${say.more}`);
  }, [say.title, say.more, scan.access]);

  if (scan.access !== "granted")
    return scan.access === "checking" ? (
      <View style={{ flex: 1, backgroundColor: t.surface }} />
    ) : (
      <CameraAccess t={t} traveller={traveller} denied={scan.access === "denied"} onAllow={scan.access === "denied" ? scan.openSettings : () => void scan.allow()} onType={onType} onUpload={onUpload} onClose={onClose} />
    );

  const line = (size: number, max: number, by: number) => Math.round(size * by) * Math.min(fontScale, max);
  // Room for two lines of each is kept at all times, so tips can come and go without anything moving.
  const least = edge.top + 62 + line(30, 1.2, 1.12) * 2 + 6 + line(16, 1.5, 1.36) * 2 + CURVE + 4;
  const live = stage.name === "looking" || stage.name === "taking";
  // A short screen can't hold every button and still show the whole page, so there the new one takes a place in the row.
  const tight = height - least < width * FILL * PAGE_RATIO + CURVE + 210;
  const self = live && scan.offers.self;
  const canLight = !!scan.lens?.hasTorch;

  return (
    <View style={{ flex: 1, backgroundColor: t.camera }}>
      <View onLayout={(e) => setPanelHeight(e.nativeEvent.layout.height)} style={{ zIndex: 2 }}>
        <Panel color={mood === "help" ? t.help : mood === "done" ? t.done : t.calm} height={least}>
          <Bar t={t} top={edge.top} title={copy.passportOf(traveller)} tint={mood === "help" ? t.helpButton : mood === "done" ? t.doneButton : t.calmButton} onClose={onClose} right={live && canLight ? <RoundButton icon="light" label={torch ? "Turn the light off" : "Turn the light on"} on={torch} onPress={() => setTorch(!torch)} color={mood === "help" ? t.helpButton : t.calmButton} ink={t.text} /> : null} />
          <View accessibilityLiveRegion="polite" style={s.say}>
            <Words t={t} accessibilityRole="header" size={30} weight="bold" max={1.2}>
              {say.title}
            </Words>
            <Words t={t} size={16} color={t.textSoft} max={1.5} style={s.more}>
              {say.more}
            </Words>
          </View>
        </Panel>
      </View>

      <View style={[s.window, { top, height: shown }]}>
        {stage.name !== "fault" && stage.name !== "got" && (
          <PassportCamera ref={camera} style={{ position: "absolute", left: 0, top: -hidden, width, height: whole }} active={scan.active} turn={scan.turn} torch={torch} zoom={scan.zoom} onFrame={scan.onFrame} onReady={scan.onReady} onFault={scan.onFault} />
        )}
        {live && <PageFrame ref={corners} width={width} frameHeight={whole} offsetY={-hidden} rest={rest} still={still} color={stage.name === "taking" ? t.frameDone : stage.hint ? t.frameHelp : t.frame} />}
        {live && <Aid t={t} hint={stage.name === "looking" ? stage.hint : null} canLight={canLight && !torch} onLight={() => setTorch(true)} />}
        {stage.name === "got" && <Caught t={t} uri={stage.photo.uri} rest={rest} still={still} />}
      </View>

      <View style={{ flex: 1 }} pointerEvents="box-none" />
      <View onLayout={(e) => setFootHeight(e.nativeEvent.layout.height)} style={[s.foot, { paddingBottom: Math.max(edge.bottom, 14) }]}>
        {stage.name === "fault" ? (
          <PillButton t={t} label="Try the camera again" onPress={scan.restart} icon="again" />
        ) : (
          <View style={s.lock}>
            <View style={s.fixed}>
              <Icon name="lock" size={15} color={t.onCamera} />
            </View>
            <Words t={t} size={13} color={t.onCamera} max={1.35} style={s.shrink}>
              Read on this phone, not saved.
            </Words>
          </View>
        )}
        {self && !tight && <PillButton t={t} label="Take it myself" onPress={scan.takeMyself} busy={stage.name === "taking"} icon="shutter" />}
        <View style={s.row}>
          {stage.name === "got" ? (
            <PillButton t={t} tone="camera" label="Take it again" onPress={scan.restart} style={s.grow} />
          ) : (
            <>
              {self && tight && <PillButton t={t} label="Take it myself" onPress={scan.takeMyself} busy={stage.name === "taking"} style={s.grow} />}
              <PillButton t={t} tone="camera" label="Type it in" onPress={onType} style={s.grow} />
              {onUpload && !(self && tight) && <PillButton t={t} tone="camera" label="Upload a photo" onPress={onUpload} style={s.grow} />}
            </>
          )}
        </View>
      </View>
    </View>
  );
}

function words(stage: Stage, name?: string): copy.Say {
  switch (stage.name) {
    case "taking":
      return copy.taking;
    case "got":
      return stage.worn ? { title: "Got most of it. Put it down.", more: "Next, check the part that was hard to read." } : copy.got;
    case "fault":
      return stage.fault === "no-camera" ? { title: "There’s no back camera.", more: "You can type it in, or upload a photo." } : { title: "The camera didn’t open.", more: "Another app may be using it. Close that, then try again." };
    case "looking":
      if (stage.missed) return copy.missed;
      if (stage.hint) return copy.tip(stage.hint, name);
      return stage.reading ? copy.reading : copy.ready;
  }
}

export function Bar({ t, top, title, tint, onClose, right, icon = "close" }: { t: ScannerTheme; top: number; title: string; tint: string; onClose(): void; right?: ReactNode; icon?: IconName }) {
  return (
    <View style={[s.bar, { paddingTop: top + 6 }]}>
      <RoundButton icon={icon} label={icon === "close" ? "Close" : "Back"} onPress={onClose} color={tint} ink={t.text} />
      <Words t={t} size={15} weight="medium" max={1.1} numberOfLines={2} style={s.who}>
        {title}
      </Words>
      <View style={s.side}>{right}</View>
    </View>
  );
}

const ARROWS: Partial<Record<Hint["detail"], IconName>> = { left: "left", right: "right", top: "up", bottom: "down" };

/** A small helper over the picture: an arrow to follow, or the light itself to switch on. It floats over the picture, so nothing moves for it. */
function Aid({ t, hint, canLight, onLight }: { t: ScannerTheme; hint: Hint | null; canLight: boolean; onLight(): void }) {
  const arrow = hint?.problem === "cut-off" ? ARROWS[hint.detail] : undefined;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {hint?.problem === "dark" && canLight && (
        <View style={s.aid}>
          <PillButton t={t} label="Turn on the light" icon="light" onPress={onLight} />
        </View>
      )}
      {/* The arrow stands at the side it points to, clear of the page. */}
      {arrow && (
        <View style={[s.arrow, s[arrow as "left"], { backgroundColor: t.cameraButton }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Icon name={arrow} size={26} color={t.frameHelp} weight={2.4} />
        </View>
      )}
    </View>
  );
}

/** The straightened page settles into the frame, so it's clear the picture was taken. */
function Caught({ t, uri, rest, still }: { t: ScannerTheme; uri: string; rest: Quad; still: boolean }) {
  const grow = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(grow, { toValue: 1, duration: still ? 0 : 260, useNativeDriver: true }).start();
  }, [grow, still]);
  const [a, , c] = rest;
  const w = c.x - a.x, h = c.y - a.y;
  return (
    <Animated.View style={{ position: "absolute", left: a.x, top: a.y, width: w, height: h, borderRadius: 14, borderWidth: 4, borderColor: t.frameDone, overflow: "hidden", opacity: grow, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1] }) }] }}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Photo of the passport page" />
    </Animated.View>
  );
}

function CameraAccess({ t, traveller, denied, onAllow, onType, onUpload, onClose }: { t: ScannerTheme; traveller?: string; denied: boolean; onAllow(): void; onType(): void; onUpload?(): void; onClose(): void }) {
  const edge = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.surface }}>
      <Panel color={denied ? t.help : t.done}>
        <Bar t={t} top={edge.top} title={copy.passportOf(traveller)} tint={denied ? t.helpButton : t.doneButton} onClose={onClose} />
        <View style={s.say}>
          <Words t={t} accessibilityRole="header" size={30} weight="bold" max={1.35}>
            {denied ? "The camera is turned off." : "Scan it instead of typing."}
          </Words>
          <Words t={t} size={16} color={t.textSoft} style={s.more}>
            {denied ? "Turn on Camera for this app in your phone’s settings, then come back." : "The camera reads the passport on this phone. Nothing is saved until you’ve checked it."}
          </Words>
        </View>
      </Panel>
      <View style={[s.access, { paddingBottom: Math.max(edge.bottom, 20) }]}>
        <PillButton t={t} label={denied ? "Open settings" : "Use the camera"} onPress={onAllow} />
        <View style={s.row}>
          <PillButton t={t} tone="soft" label="Type it in" onPress={onType} style={s.grow} />
          {onUpload && <PillButton t={t} tone="soft" label="Upload a photo" onPress={onUpload} style={s.grow} />}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 8 },
  who: { flex: 1, textAlign: "center", paddingHorizontal: 8 },
  side: { width: 44, height: 44 },
  say: { paddingHorizontal: 20 },
  more: { marginTop: 6 },
  window: { position: "absolute", left: 0, right: 0, overflow: "hidden" },
  aid: { position: "absolute", left: 20, right: 20, bottom: 16, alignItems: "center" },
  arrow: { position: "absolute", width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  left: { left: 12, top: "50%", marginTop: -14 },
  right: { right: 12, top: "50%", marginTop: -14 },
  up: { top: CURVE + 10, left: "50%", marginLeft: -26 },
  down: { bottom: 14, left: "50%", marginLeft: -26 },
  foot: { paddingHorizontal: 20, gap: 10, paddingTop: 4 },
  lock: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, minHeight: 24 },
  fixed: { flexShrink: 0 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: "row", gap: 10 },
  grow: { flex: 1 },
  access: { flex: 1, justifyContent: "flex-end", paddingHorizontal: 20, gap: 10 },
});

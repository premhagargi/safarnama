/** Joins the camera to the scan logic, and turns what it says into what the screen shows. */
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { AppState, Linking } from "react-native";
import { ScanSession, planZoom, type Frame, type Hint, type Quad, type ScanDraft, type ScanState, type Spots, type View as FrameView } from "./core";
import { scanner, type CameraFault, type CameraHandle, type LensInfo, type Photo, type Taken } from "./native";

export type ScanResult = { draft: ScanDraft; photo: Photo | null; spots: Spots };
export type Access = "checking" | "ask" | "denied" | "granted";
export type Stage =
  | { name: "looking"; hint: Hint | null; reading: boolean; missed: boolean }
  | { name: "taking" }
  | { name: "got"; photo: Photo; quad: Quad | null; result: ScanResult; worn: boolean }
  | { name: "fault"; fault: CameraFault | "quiet" };

/** Longest side of the page photo that is kept, and its JPEG quality: sharp enough to read, small enough to upload anywhere. */
const PAGE = { longest: 2000, quality: 88 };
/** The camera should send its first frame well inside this time. */
const QUIET_MS = 6000;
const looking = (missed = false): Stage => ({ name: "looking", hint: null, reading: false, missed });

const sameHint = (a: Hint | null, b: Hint | null) => a?.problem === b?.problem && a?.detail === b?.detail && a?.wording === b?.wording;

export function useScan({ camera, view, today, onQuad }: { camera: RefObject<CameraHandle | null>; view: FrameView; today: string; onQuad(q: Quad | null): void }) {
  const [access, setAccess] = useState<Access>("checking");
  const [stage, setStage] = useState<Stage>(looking);
  const [offers, setOffers] = useState({ self: false, all: false });
  const [turn, setTurn] = useState(0);
  const [lens, setLens] = useState<LensInfo | null>(null);
  const [awake, setAwake] = useState(true);
  /** A frame has come. The lens is described the moment the camera binds, which is no proof it sends pictures. */
  const [seen, setSeen] = useState(false);
  const session = useRef<ScanSession | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  const fails = useRef(0);
  /** A steadier "reading" than the raw one: it has to last before the words change. */
  const readingSince = useRef<number | null>(null);
  const missedUntil = useRef(0);

  const refresh = useCallback(async () => {
    const p = await scanner.getPermissionAsync();
    if (alive.current) setAccess(p.granted ? "granted" : p.canAskAgain ? "ask" : "denied");
  }, []);

  useEffect(() => {
    alive.current = true;
    void refresh().catch(() => alive.current && setAccess("ask"));
    const sub = AppState.addEventListener("change", (s) => {
      setAwake(s === "active");
      // They may be coming back from Settings.
      if (s === "active") void refresh().catch(() => undefined);
    });
    return () => {
      alive.current = false;
      sub.remove();
    };
  }, [refresh]);

  const active = access === "granted" && awake && (stage.name === "looking" || stage.name === "taking");

  // If the camera opens but sends nothing, say so instead of leaving a black window.
  useEffect(() => {
    if (!active || seen) return;
    const timer = setTimeout(() => setStage({ name: "fault", fault: "quiet" }), QUIET_MS);
    return () => clearTimeout(timer);
  }, [active, seen]);

  const allow = useCallback(async () => {
    const p = await scanner.requestPermissionAsync();
    if (alive.current) setAccess(p.granted ? "granted" : p.canAskAgain ? "ask" : "denied");
  }, []);

  /** A failed photo is news to read, so tips wait for it. */
  const tellMissed = (yes: boolean) => {
    if (yes) missedUntil.current = Date.now() + 3500;
    return yes;
  };

  const take = useCallback(
    async (byHand: boolean, known: ScanState | null) => {
      const s = session.current;
      if (!s || !camera.current || busy.current) return;
      busy.current = true;
      setStage({ name: "taking" });
      let taken: Taken | null = null;
      try {
        taken = await camera.current.takePhotoAsync();
        const verdict = s.photo(taken.frame, byHand);
        const fallback = verdict === "again" && known?.phase === "worn" ? known : null;
        if (verdict === "again" && !fallback) {
          void scanner.discardAsync(taken.uri).catch(() => undefined);
          fails.current++;
          if (alive.current) setStage(looking(tellMissed(byHand || fails.current > 2)));
          return;
        }
        const now = fallback ?? s.current;
        const draft = now.draft;
        if (!draft) throw new Error("nothing read");
        const quad = now.quad;
        const photo = quad ? await scanner.cutPhotoAsync(taken.uri, quad.flatMap((p) => [p.x, p.y]), PAGE.longest, PAGE.quality) : taken;
        if (!alive.current) return void scanner.discardAsync(photo.uri).catch(() => undefined);
        setStage({ name: "got", photo, quad, result: { draft, photo, spots: fallback ? {} : s.current.spots }, worn: (fallback ? "worn" : verdict) === "worn" });
      } catch {
        if (taken) void scanner.discardAsync(taken.uri).catch(() => undefined);
        if (alive.current) setStage(looking(tellMissed(true)));
      } finally {
        busy.current = false;
      }
    },
    [camera]
  );

  const onFrame = useCallback(
    (e: { nativeEvent: Frame }) => {
      setSeen(true);
      if (busy.current) return;
      session.current ??= new ScanSession(today, view);
      const s = session.current.push(e.nativeEvent);
      onQuad(s.quad);
      setTurn(s.turn);
      setOffers((o) => (o.self === s.offerSelf && o.all === s.offerAll ? o : { self: s.offerSelf, all: s.offerAll }));
      if (s.phase === "shoot" || s.phase === "worn") return void take(s.phase === "worn", s.phase === "worn" ? s : null);
      const at = e.nativeEvent.at;
      if (s.phase !== "reading") readingSince.current = null;
      else readingSince.current ??= at;
      const reading = readingSince.current !== null && at - readingSince.current > 500;
      setStage((was) => {
        if (was.name !== "looking") return was;
        const missed = was.missed && Date.now() < missedUntil.current;
        return sameHint(was.hint, s.hint) && was.reading === reading && was.missed === missed ? was : { name: "looking", hint: s.hint, reading, missed };
      });
    },
    [onQuad, take, today, view]
  );

  const restart = useCallback(() => {
    if (stage.name === "got") void scanner.discardAsync(stage.photo.uri).catch(() => undefined);
    session.current = null;
    readingSince.current = null;
    fails.current = 0;
    setOffers({ self: false, all: false });
    setLens(null);
    setSeen(false);
    setTurn(0);
    onQuad(null);
    setStage(looking());
  }, [onQuad, stage]);

  return {
    access,
    stage,
    offers,
    turn,
    lens,
    active,
    zoom: lens ? planZoom(lens).zoom : 1,
    allow,
    restart,
    openSettings: () => void Linking.openSettings(),
    takeMyself: () => void take(true, null),
    onFrame,
    onReady: useCallback((e: { nativeEvent: LensInfo }) => setLens(e.nativeEvent), []),
    onFault: useCallback((e: { nativeEvent: { code: CameraFault } }) => setStage({ name: "fault", fault: e.nativeEvent.code }), []),
  };
}

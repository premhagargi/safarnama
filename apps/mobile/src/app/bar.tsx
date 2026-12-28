import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { added, barStore, isUsual, MOST, moved, removed, USUAL } from "~/features/bar/choice";
import { ACCOUNT, EXPLORE, placeFor, PLACES, type Place } from "~/features/bar/places";
import { PILL } from "~/features/bar/room";
import { goBack } from "~/lib/back";
import { haptic } from "~/lib/haptics";
import { color, radius, space, TAP } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { toast } from "~/ui/toast";
import { Txt } from "~/ui/Txt";

const GLIDE = LinearTransition.springify().mass(1).stiffness(260).damping(28);

/** The guest arranges their own bottom bar. The one drawn on top is the real thing, and changes with every tap. */
export default function BarScreen() {
  const { bottom } = useSafeAreaInsets();
  const chosen = barStore.useValue();
  const on = chosen.flatMap((r) => placeFor(r) ?? []);
  const off = PLACES.filter((p) => !chosen.includes(p.route));
  const full = chosen.length >= MOST;

  const add = (p: Place) => {
    if (full) {
      haptic.fix();
      return toast(`The bar holds ${MOST + 2}. Take one off first.`);
    }
    haptic.tick();
    barStore.set((now) => added(now, p.route));
  };
  const take = (p: Place) => {
    haptic.tick();
    barStore.set((now) => removed(now, p.route));
  };
  const step = (p: Place, by: -1 | 1) => {
    haptic.tick();
    barStore.set((now) => moved(now, p.route, by));
  };

  return (
    <Page title="Your bottom bar" onBack={goBack("/account")}>
      <View style={styles.stage} accessible accessibilityLabel={`Your bar: ${[EXPLORE, ...on, ACCOUNT].map((p) => p.title).join(", ")}`}>
        <View style={styles.pill}>
          {[EXPLORE, ...on, ACCOUNT].map((p, i) => (
            <Animated.View key={p.route} layout={GLIDE} entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={[styles.tab, i === 0 && styles.here]}>
              <Icon name={p.icon} size={20} color={i === 0 ? color.action : color.inkSoft} filled={i === 0} />
              <Txt as="tab" numberOfLines={1} style={{ color: i === 0 ? color.action : color.inkSoft }}>
                {p.title}
              </Txt>
            </Animated.View>
          ))}
        </View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: bottom + space.xl }}>
        <Animated.View layout={GLIDE} style={styles.head}>
          <Txt as="heading" accessibilityRole="header" style={styles.fill}>
            On your bar
          </Txt>
          {isUsual(chosen) ? null : (
            <Press onPress={() => (haptic.tick(), barStore.set([...USUAL]))} accessibilityLabel="Put the bar back as it was" style={styles.reset}>
              <Txt as="label" tone="action">
                Reset
              </Txt>
            </Press>
          )}
        </Animated.View>
        <Row place={EXPLORE} note="Always first" />
        {on.map((p, i) => (
          <Row key={p.route} place={p} note={p.about}>
            <Small icon="arrowUp" label={`Move ${p.title} up`} onPress={() => step(p, -1)} off={i === 0} />
            <Small icon="arrowUp" down label={`Move ${p.title} down`} onPress={() => step(p, 1)} off={i === on.length - 1} />
            <Small icon="minus" label={`Take ${p.title} off the bar`} onPress={() => take(p)} />
          </Row>
        ))}
        <Row place={ACCOUNT} note="Always last" />

        <Animated.View layout={GLIDE} style={styles.head}>
          <Txt as="heading" accessibilityRole="header" style={styles.fill}>
            Add to it
          </Txt>
          <Txt as="small" tone="muted">
            {full ? "The bar is full" : `Room for ${MOST - chosen.length} more`}
          </Txt>
        </Animated.View>
        {off.map((p) => (
          <Row key={p.route} place={p} note={p.about} quiet={full}>
            <Small icon="plus" label={`Add ${p.title} to the bar`} onPress={() => add(p)} />
          </Row>
        ))}
      </ScrollView>
    </Page>
  );
}

function Row({ place, note, quiet = false, children }: { place: Place; note: string; quiet?: boolean; children?: ReactNode }) {
  return (
    <Animated.View layout={GLIDE} entering={FadeIn.duration(180)} style={styles.row}>
      <Icon name={place.icon} size={21} color={quiet ? color.inkMuted : color.inkSoft} />
      <View style={styles.fill}>
        <Txt as="strong" tone={quiet ? "muted" : "ink"}>
          {place.title}
        </Txt>
        <Txt as="small" tone="muted">
          {note}
        </Txt>
      </View>
      {children}
    </Animated.View>
  );
}

function Small({ icon, label, onPress, off = false, down = false }: { icon: "arrowUp" | "minus" | "plus"; label: string; onPress: () => void; off?: boolean; down?: boolean }) {
  return (
    <Press onPress={onPress} disabled={off} faded={off} give={0.9} hitSlop={2} accessibilityLabel={label} accessibilityState={{ disabled: off }} style={styles.small}>
      <View style={down ? styles.down : null}>
        <Icon name={icon} size={18} />
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: space.gutter, marginTop: space.xs, marginBottom: space.s, paddingVertical: space.xl, paddingHorizontal: space.m, borderRadius: radius.panel, backgroundColor: color.sky },
  pill: { height: PILL, flexDirection: "row", padding: 5, borderRadius: PILL / 2, backgroundColor: color.surface, boxShadow: "0 12px 24px -10px rgba(39, 38, 45, 0.35)" },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2, borderRadius: PILL / 2 },
  here: { backgroundColor: "#f8e4e0" },
  head: { flexDirection: "row", alignItems: "center", minHeight: TAP, marginTop: space.s },
  reset: { minHeight: TAP, justifyContent: "center", paddingLeft: space.m },
  fill: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 60, paddingVertical: space.s, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  small: { width: 40, height: 40, borderRadius: 20, backgroundColor: color.sunk, alignItems: "center", justifyContent: "center" },
  down: { transform: [{ rotate: "180deg" }] },
});

import { useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { haptic } from "~/lib/haptics";
import type { CatalogueTrip, OriginCity } from "~/lib/trips";
import { color, face, radius } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Sheet } from "~/ui/Sheet";
import { Txt } from "~/ui/Txt";
import { TripPhoto } from "../TripPhoto";
import { SIDE, look, paper } from "./look";

/** One day in full, as the site opens it: its photo, every stop, and the days either side. */
export function DaySheet({ trip, first, from }: { trip: CatalogueTrip; first: number; from: OriginCity | null }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(first);
  const days = trip.itinerary;
  const day = days[index];
  if (!day) return null;
  const photo = trip.photos.length ? trip.photos[index % trip.photos.length] : undefined;
  const before = days[index - 1];
  const after = days[index + 1];
  const go = (to: number) => {
    haptic.tick();
    setIndex(to);
  };
  return (
    <Sheet
      title={photo ? "" : day.title}
      page={String(index)}
      media={
        photo ? (
          <View style={styles.photo}>
            <TripPhoto photo={photo} tone={trip.tone} width={width} describe centred />
          </View>
        ) : undefined
      }
      foot={
        before || after ? (
          <View style={styles.foot}>
            {before ? (
              <Press onPress={() => go(index - 1)} accessibilityLabel={`Back to day ${before.day}`} style={[styles.button, styles.quiet]}>
                <Icon name="arrowLeft" size={16} />
                <Txt as="kicker" style={styles.label}>
                  Day {before.day}
                </Txt>
              </Press>
            ) : (
              <View />
            )}
            {after ? (
              <Press onPress={() => go(index + 1)} accessibilityLabel={`On to day ${after.day}`} style={[styles.button, styles.loud]}>
                <Txt as="kicker" style={[styles.label, styles.onLoud]}>
                  Day {after.day}
                </Txt>
                <Icon name="arrowRight" size={16} color={color.onAction} />
              </Press>
            ) : null}
          </View>
        ) : undefined
      }
    >
      <View style={styles.body}>
        <Txt as="kicker" style={look.meta}>
          Day {day.day} of {days.length}
        </Txt>
        {photo ? (
          <Txt as="title" accessibilityRole="header" style={look.title}>
            {day.title}
          </Txt>
        ) : null}
        {index === 0 ? <GettingThere trip={trip} from={from} /> : null}
        <View>
          {day.rows.map((r, i) => {
            const star = r.kind === "experience";
            return (
              <View key={`${r.time}${r.title}`} style={styles.row} accessible>
                <Txt style={[look.pill, look.tabular, styles.time]}>
                  {r.time}
                </Txt>
                <View style={styles.rail}>
                  <View style={[styles.dot, star && styles.dotOn]} />
                  {i < days[index]!.rows.length - 1 ? <View style={styles.line} /> : null}
                </View>
                <View style={styles.what}>
                  <Txt style={look.textBold}>{r.title}</Txt>
                  {r.line ? <Txt style={look.small}>{r.line}</Txt> : null}
                  {r.duration ? (
                    <Txt as="kicker" style={look.meta}>
                      {r.duration}
                    </Txt>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Sheet>
  );
}

/** How the guest gets there from their city, and where everyone meets. */
function GettingThere({ trip, from }: { trip: CatalogueTrip; from: OriginCity | null }) {
  const legs = (from && trip.transit?.[from]) || Object.values(trip.transit ?? {})[0] || [];
  return (
    <View style={styles.there}>
      {trip.transit ? (
        legs.map((l) => (
          <View key={`${l.depart}${l.from}`} accessible>
            <Txt style={look.pill}>
              {l.from} → {l.to}
            </Txt>
            <Txt style={look.small}>
              {l.mode} · leaves {l.depart}, arrives {l.arrive}
            </Txt>
          </View>
        ))
      ) : (
        <Txt style={look.smallSoft}>
          <Txt style={look.pill}>Make your own way.</Txt> We share directions and options when you book.
        </Txt>
      )}
      <View style={styles.meet}>
        <Txt style={look.smallSoft}>
          <Txt style={look.pill}>Assembly:</Txt> {trip.assembly}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { height: 224, backgroundColor: paper.deep },
  body: { padding: SIDE, gap: 16 },
  there: { padding: 16, borderRadius: 16, borderWidth: 1, borderColor: color.paperLine, backgroundColor: color.paper, gap: 12 },
  meet: { borderTopWidth: 1, borderTopColor: color.paperLine, paddingTop: 12 },
  row: { flexDirection: "row", gap: 12 },
  time: { minWidth: 52, paddingTop: 2, color: color.inkMuted },
  rail: { width: 16, alignItems: "center" },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: "rgba(39, 38, 45, 0.35)", backgroundColor: paper.card, marginTop: 7 },
  dotOn: { borderColor: color.action, backgroundColor: color.action },
  line: { flex: 1, width: 1, marginTop: 4, backgroundColor: color.paperLine },
  what: { flex: 1, gap: 4, paddingBottom: 20 },
  foot: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  button: { flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingHorizontal: 22, borderRadius: radius.pill },
  quiet: { borderWidth: 1, borderColor: "#cdbfae" },
  loud: { backgroundColor: color.action },
  label: { fontFamily: face.semibold, fontSize: 12, lineHeight: 19.2, letterSpacing: 0.96, textTransform: "uppercase" },
  onLoud: { color: color.onAction },
});

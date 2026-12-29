import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import { DESTINATIONS } from "@/data/destinations";
import { call } from "~/lib/call";
import { OFFICE, PHONE } from "~/lib/site";
import { color, face, space } from "~/theme/tokens";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";
import { COMPANY, HELP, LEGAL, open, TRAVEL, type Way } from "../menu/ways";
import { Kicker } from "../site/kit";

/** The site's footer: every way on from here, and how to reach a person. */
export function SiteFoot({ room }: { /** Left free at the end, for the bar that floats over it. */ room: number }) {
  return (
    <View style={[styles.foot, { paddingBottom: room }]}>
      <Image source={require("~assets/logo-dark.png")} style={styles.logo} contentFit="contain" accessibilityLabel="One X Destiny" />
      <Txt maxFontSizeMultiplier={1.3} style={styles.line}>
        Places worth keeping.
      </Txt>
      <Txt tone="muted">A members’ travel club. Small-group tours and stay-led vacations, with a host on the ground and a card at the end of every trip.</Txt>
      <View>
        {OFFICE.map((l) => (
          <Txt key={l} as="small" tone="muted">
            {l}
          </Txt>
        ))}
        <Press onPress={() => void call()} accessibilityLabel={`Call ${PHONE.display}`} style={styles.call}>
          <Txt as="strong">{PHONE.display}</Txt>
        </Press>
      </View>
      <View style={styles.columns}>
        <Column title="Travel" ways={TRAVEL} />
        <Column title="Destinations" ways={DESTINATIONS.map((d) => ({ label: d.city, to: `/place/${d.slug}` }))} />
      </View>
      <View style={styles.columns}>
        <Column title="Company" ways={COMPANY} />
        <Column title="Help" ways={[...HELP, ...LEGAL]} />
      </View>
      <Txt as="small" tone="muted">
        © {new Date().getFullYear()} One X Destiny. All rights reserved.
      </Txt>
    </View>
  );
}

function Column({ title, ways }: { title: string; ways: readonly Way[] }) {
  return (
    <View style={styles.column}>
      <Kicker>{title}</Kicker>
      <View>
        {ways.map((w) => (
          <Press key={w.label} onPress={() => open(w)} accessibilityRole="link" style={styles.link}>
            <Txt tone="soft">{w.label}</Txt>
          </Press>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { backgroundColor: "#f2e6d7", paddingHorizontal: space.gutter, paddingTop: 48, gap: space.gutter },
  logo: { width: 132, height: 36 },
  line: { fontFamily: face.light, fontSize: 23, lineHeight: 28, color: color.ink },
  call: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  columns: { flexDirection: "row", gap: space.l, marginTop: space.m },
  column: { flex: 1, gap: space.s },
  link: { minHeight: 44, justifyContent: "center" },
});

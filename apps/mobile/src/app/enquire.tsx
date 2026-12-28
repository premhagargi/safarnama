import { useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import { EnquiryForm } from "~/features/ask/EnquiryForm";
import { Panel } from "~/features/site/kit";
import { PageHead, SitePage } from "~/features/site/SitePage";
import { call } from "~/lib/call";
import { useTrip } from "~/lib/catalogue";
import { OFFICE, PHONE } from "~/lib/site";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { Txt } from "~/ui/Txt";

export default function EnquireScreen() {
  const { trip: slug, place } = useLocalSearchParams<{ trip?: string; place?: string }>();
  const trip = useTrip(slug);
  return (
    <SitePage title="Ask us" hero={<PageHead kicker={trip ? `About ${trip.name}` : "Plan a trip"} lead="Tell us where you would" rest="like to be." intro="Not sure which place, which dates, or whether a trip suits you? Ask. A person, not a form, will write back, usually within a day." />}>
      <View style={styles.body}>
        <Press onPress={() => void call()} accessibilityLabel={`Call us on ${PHONE.display}`} style={styles.call}>
          <Icon name="phone" size={21} />
          <View style={styles.fill}>
            <Txt as="strong">Rather talk?</Txt>
            <Txt as="small" tone="soft">
              {PHONE.display}
            </Txt>
          </View>
          <Icon name="chevronRight" size={18} color={color.inkSoft} />
        </Press>
        <Panel>
          <EnquiryForm key={slug ?? "any"} from="enquire" trip={slug ?? ""} interest={place ?? ""} />
        </Panel>
        <Txt as="small" tone="muted">
          Our office: {OFFICE.join(", ")}
        </Txt>
      </View>
    </SitePage>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, gap: space.gutter },
  call: { flexDirection: "row", alignItems: "center", gap: space.l, padding: space.l, borderRadius: radius.panel, backgroundColor: color.sage },
  fill: { flex: 1 },
});

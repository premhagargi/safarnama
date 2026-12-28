import { StyleSheet, View } from "react-native";
import { haptic } from "~/lib/haptics";
import { color, radius, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Press } from "~/ui/Press";
import { askStore } from "~/ui/Select";
import { Sheet, useSheet } from "~/ui/Sheet";
import { Notice } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function ChooseScreen() {
  const ask = askStore.useValue();
  return <Sheet title={ask?.title ?? "Choose"}>{ask ? <Choices /> : <Notice title="Nothing to choose here." text="Go back and try again." />}</Sheet>;
}

function Choices() {
  const { close } = useSheet();
  const ask = askStore.useValue();
  if (!ask) return null;
  return (
    <View style={styles.list} accessibilityRole="radiogroup">
      {ask.options.map((o) => {
        const on = o.value === ask.value;
        return (
          <Press
            key={o.value}
            give={0.985}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.detail ? `${o.label}. ${o.detail}` : o.label}
            onPress={() => {
              haptic.tick();
              ask.pick(o.value);
              close();
            }}
            style={[styles.row, on && styles.on]}
          >
            <View style={styles.words}>
              <Txt as="strong">{o.label}</Txt>
              {o.detail ? (
                <Txt as="small" tone="muted">
                  {o.detail}
                </Txt>
              ) : null}
            </View>
            {on ? <Icon name="check" size={20} color={color.action} stroke={2.4} /> : null}
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.m },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 48, paddingVertical: space.s, paddingHorizontal: space.m, borderRadius: radius.field },
  on: { backgroundColor: color.sunk },
  words: { flex: 1 },
});

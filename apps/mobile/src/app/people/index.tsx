import { router } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { passportWords, usePeople } from "~/features/people/data";
import { explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { color, radius, space } from "~/theme/tokens";
import { Button } from "~/ui/Button";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { Ghost, Notice, Trouble } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function PeopleScreen() {
  const { bottom } = useSafeAreaInsets();
  const people = usePeople();
  const [pulling, setPulling] = useState(false);
  const add = () => router.push({ pathname: "/people/[id]", params: { id: "new" } });
  return (
    <Page title="People and passports" onBack={goBack("/account")}>
      {people.rows ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: bottom + space.xl }}
          refreshControl={
            <RefreshControl
              refreshing={pulling}
              colors={[color.action]}
              onRefresh={() => {
                setPulling(true);
                void people.refetch().finally(() => setPulling(false));
              }}
            />
          }
        >
          {people.rows.length === 0 ? (
            <Notice title="Start with yourself." text="Save your details once. Then add the people you travel with, and booking takes a tap.">
              <Button label="Add yourself" onPress={add} />
            </Notice>
          ) : (
            <View style={styles.list}>
              {people.rows.map((p) => {
                const words = p.passport ? passportWords(p.passport) : null;
                return (
                  <Press key={p.id} onPress={() => router.push({ pathname: "/people/[id]", params: { id: p.id } })} give={0.985} accessibilityLabel={`${p.fullName}. ${words ? `Passport ${words.text}` : "No passport saved"}`} style={styles.row}>
                    <View style={[styles.face, { backgroundColor: p.isLead ? color.sky : color.sunk }]}>
                      <Txt as="row">{p.fullName.trim().charAt(0).toUpperCase()}</Txt>
                    </View>
                    <View style={styles.fill}>
                      <Txt as="strong">{p.fullName}</Txt>
                      <Txt as="small" tone="muted" style={words?.tone === "over" ? styles.over : words?.tone === "soon" ? styles.soon : null}>
                        {words ? words.text : people.off ? "Details saved" : people.waiting ? " " : "No passport saved"}
                      </Txt>
                    </View>
                    <Icon name="chevronRight" size={18} color={color.inkMuted} />
                  </Press>
                );
              })}
              <Button label="Add someone" kind="quiet" onPress={add} style={styles.add} />
            </View>
          )}
          <View style={styles.safe}>
            <Icon name="lock" size={20} color={color.inkSoft} />
            <Txt as="small" tone="soft" style={styles.fill}>
              Passports are encrypted and yours alone. Our team sees one only when you send it for a trip. They’re deleted when you say so, when they expire, or after a year without a trip that uses them.
            </Txt>
          </View>
        </ScrollView>
      ) : people.error ? (
        <Trouble title="We couldn’t load your people." text={explain(people.error)} onRetry={() => void people.refetch()} busy={people.busy} />
      ) : (
        <View style={styles.wait} accessible accessibilityRole="progressbar" accessibilityLabel="Loading your people">
          <Ghost style={{ height: 52, borderRadius: radius.field }} />
          <Ghost style={{ height: 52, borderRadius: radius.field }} />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.gutter },
  row: { flexDirection: "row", alignItems: "center", gap: space.l, minHeight: 76 },
  face: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  fill: { flex: 1 },
  over: { color: color.actionPressed },
  soon: { color: color.warn },
  add: { marginTop: space.m },
  safe: { flexDirection: "row", gap: space.m, padding: space.gutter, paddingTop: space.xl },
  wait: { padding: space.gutter, gap: space.l },
});

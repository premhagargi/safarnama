import { router } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useProfile } from "~/features/account/profile";
import { explain } from "~/lib/api";
import { goBack } from "~/lib/back";
import { useCatalogue } from "~/lib/catalogue";
import { useCity } from "~/lib/prefs";
import { color, space } from "~/theme/tokens";
import { Icon } from "~/ui/Icon";
import { Page } from "~/ui/Page";
import { Press } from "~/ui/Press";
import { Ghost, Trouble } from "~/ui/States";
import { Txt } from "~/ui/Txt";

export default function DetailsScreen() {
  const { bottom } = useSafeAreaInsets();
  const profile = useProfile();
  const { data } = useCatalogue();
  const city = useCity();
  const me = profile.data;
  const edit = (field: "name" | "companyName" | "gstin") => () => router.push({ pathname: "/edit/[field]", params: { field } });
  return (
    <Page title="Your details" onBack={goBack("/account")}>
      {me ? (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: bottom + space.xl }]}>
          <View>
            <Detail label="Name" value={me.name} onPress={edit("name")} />
            <Detail label="Leaving from" value={data?.origins.find((o) => o.slug === city)?.name ?? null} onPress={() => router.push("/city")} />
            <Detail label="Email" value={me.email} />
            <Detail label="Mobile" value={me.phone} none="Added when you book" />
            <Txt as="small" tone="muted" style={styles.note}>
              To change your email or mobile, ask us in Help. We check it’s you first.
            </Txt>
          </View>
          <View>
            <Txt as="title" accessibilityRole="header" style={styles.head}>
              For invoices
            </Txt>
            <Detail label="Company" value={me.companyName} onPress={edit("companyName")} />
            <Detail label="GSTIN" value={me.gstin} onPress={edit("gstin")} />
          </View>
          <View>
            <Txt as="title" accessibilityRole="header" style={styles.head}>
              Your data
            </Txt>
            <Press onPress={() => router.push({ pathname: "/edit/[field]", params: { field: "download" } })} style={styles.plain}>
              <Txt as="strong">Get a copy</Txt>
            </Press>
            <Press onPress={() => router.push({ pathname: "/edit/[field]", params: { field: "delete" } })} style={styles.plain}>
              <Txt as="strong" style={styles.danger}>
                Delete my account
              </Txt>
            </Press>
          </View>
        </ScrollView>
      ) : profile.isError ? (
        <Trouble title="We couldn’t load your details." text={explain(profile.error)} onRetry={() => void profile.refetch()} busy={profile.isFetching} />
      ) : (
        <View style={[styles.body, styles.wait]} accessible accessibilityRole="progressbar" accessibilityLabel="Loading your details">
          {[0, 1, 2, 3].map((n) => (
            <Ghost key={n} style={{ height: 40, width: n % 2 ? "48%" : "62%" }} />
          ))}
        </View>
      )}
    </Page>
  );
}

function Detail({ label, value, none = "Not added", onPress }: { label: string; value: string | null; none?: string; onPress?: () => void }) {
  const inside = (
    <>
      <View style={styles.fill}>
        <Txt as="small" tone="muted">
          {label}
        </Txt>
        <Txt as={value ? "strong" : "body"} tone={value ? "ink" : "muted"}>
          {value ?? none}
        </Txt>
      </View>
      {onPress ? <Icon name="edit" size={20} color={color.inkMuted} /> : null}
    </>
  );
  return onPress ? (
    <Press onPress={onPress} give={0.985} accessibilityLabel={`${label}: ${value ?? none}. Change it`} style={styles.row}>
      {inside}
    </Press>
  ) : (
    <View style={styles.row} accessible>
      {inside}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingTop: space.s, gap: space.xl },
  wait: { paddingTop: space.l },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, minHeight: 68, paddingVertical: space.s, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  fill: { flex: 1 },
  note: { marginTop: space.m },
  head: { marginBottom: space.xs },
  plain: { minHeight: 52, justifyContent: "center", alignSelf: "flex-start" },
  danger: { color: color.actionPressed },
});

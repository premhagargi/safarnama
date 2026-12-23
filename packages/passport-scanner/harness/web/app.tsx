import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PassportFlow, type CheckedPassport } from "../../src";

const q = new URLSearchParams(location.search);
const font = (w: number) => ({ fontFamily: "DM Sans", fontWeight: String(w) as "400" });
const theme = { font: { regular: font(420), medium: font(620), bold: font(690) } };
const tell = (what: string, data?: unknown) => ((window as any).log ??= []).push([Math.round(performance.now()), what, data]);

function Page() {
  const [end, setEnd] = useState<string | null>(null);
  let tries = 0;
  if (end) return <View style={{ flex: 1, padding: 40 }}><Text testID="end">{end}</Text></View>;
  return (
    <PassportFlow
      traveller={q.get("name") === "none" ? undefined : q.get("name") ?? "Asha"}
      today="2026-12-23"
      tripEnds={q.get("ends") ?? "2027-02-10"}
      bookedName={q.get("booked") ?? undefined}
      theme={theme}
      onType={() => (tell("type"), setEnd("typing"))}
      onUpload={() => (tell("upload"), setEnd("uploading"))}
      onClose={() => (tell("close"), setEnd("closed"))}
      onSave={async (d: CheckedPassport, photo) => {
        await new Promise((r) => setTimeout(r, 900));
        if (q.get("save") === "fail" && !tries++) throw new Error("offline");
        tell("saved", { ...d, photo: !!photo });
        setEnd("saved");
      }}
    />
  );
}
const edge = { top: Number(q.get("top") ?? 32), bottom: Number(q.get("bottom") ?? 20), left: 0, right: 0 };
createRoot(document.getElementById("root")!).render(
  <SafeAreaProvider initialMetrics={{ insets: edge, frame: { x: 0, y: 0, width: innerWidth, height: innerHeight } }}>
    <Page />
  </SafeAreaProvider>
);

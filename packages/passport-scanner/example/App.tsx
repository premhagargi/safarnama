/** Scan a passport on a real phone and see what was read. Nothing is kept: closing the result clears it. */
import { PassportFlow, type CheckedPassport } from "@onexdestiny/passport-scanner";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function App() {
  const [open, setOpen] = useState(false);
  const [started, setStarted] = useState(0);
  const [note, setNote] = useState("Lay the passport flat, open at the photo page.");

  const start = () => {
    setStarted(Date.now());
    setOpen(true);
  };
  const end = (text: string) => {
    setNote(text);
    setOpen(false);
  };
  /** Counts what was filled in without showing it, so this screen can be shared safely. */
  const saved = async (d: CheckedPassport) => {
    const filled = Object.values(d).filter(Boolean).length;
    end(`Done in ${Math.round((Date.now() - started) / 1000)} seconds, ${filled} details filled in. Nothing was kept.`);
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {open ? (
        <PassportFlow today={today()} onSave={saved} onType={() => end("You pressed Type it in.")} onUpload={() => end("You pressed Upload a photo.")} onClose={() => end("You closed the scanner.")} />
      ) : (
        <SafeAreaView style={s.home}>
          <Text style={s.title}>Passport scanner test</Text>
          <Text style={s.note}>{note}</Text>
          <Pressable accessibilityRole="button" onPress={start} style={({ pressed }) => [s.button, pressed && { opacity: 0.8 }]}>
            <Text style={s.label}>Scan a passport</Text>
          </Pressable>
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  home: { flex: 1, justifyContent: "center", padding: 24, gap: 14, backgroundColor: "#fffdf9" },
  title: { fontSize: 30, fontWeight: "700", color: "#27262d", letterSpacing: -0.8 },
  note: { fontSize: 17, lineHeight: 24, color: "#4a4851", minHeight: 72 },
  button: { minHeight: 52, borderRadius: 26, backgroundColor: "#c42746", alignItems: "center", justifyContent: "center" },
  label: { fontSize: 17, fontWeight: "600", color: "#ffffff" },
});

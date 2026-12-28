import { router } from "expo-router";
import { Image } from "expo-image";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { js, parseMessage } from "~/lib/bridge";
import { getState, setState } from "~/lib/store";
import { CrmView, type CrmViewHandle } from "~/ui/CrmView";
import { Icon } from "~/ui/Icon";
import { font, usePalette } from "~/ui/theme";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The CRM's own sign-in, for team accounts only. A guest's account can't sign in here. */
export default function SignIn() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const helper = useRef<CrmViewHandle>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const submit = () => {
    if (busy) return;
    const e = email.trim().toLowerCase();
    if (!EMAIL.test(e)) return setError("Enter the email address of your CRM account.");
    if (!password) return setError("Enter your password.");
    setError(null);
    setBusy(true);
    helper.current?.inject(js.signIn(e, password));
    timer.current = setTimeout(() => {
      setBusy(false);
      setError("The CRM didn't answer. Check your connection and try again.");
    }, 20000);
  };

  const onResult = (raw: string) => {
    const m = parseMessage(raw);
    if (m?.type !== "sign-in-result") return;
    if (timer.current) clearTimeout(timer.current);
    setBusy(false);
    if (m.ok && m.email) {
      setPassword("");
      setState({
        session: { state: "in", email: m.email, name: m.name ?? null, role: m.role ?? "ADMIN" },
        generation: getState().generation + 1,
        overlay: false,
      });
      router.replace("/");
      return;
    }
    if (m.status === 0) setError("We couldn't reach the CRM. Check your connection and try again.");
    else if (m.status === 429) setError(m.error ?? "Too many tries. Wait a few minutes, then try again.");
    else if (m.status === 401 || m.status === 403 || m.status === 400) setError("That email and password don't match a CRM account.");
    else setError(m.error ?? "Something went wrong on our side. Try again in a moment.");
  };

  const field = [styles.input, { color: p.ink, backgroundColor: p.surface, borderColor: p.line }];

  return (
    <View style={[styles.fill, { backgroundColor: p.canvas }]}>
      <View style={styles.helper} pointerEvents="none">
        <CrmView ref={helper} path="/robots.txt" bottomInset={0} helper onPageMessage={onResult} />
      </View>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }]}
        >
          <Animated.View entering={FadeIn.duration(260)}>
            <Image
              source={p.dark ? require("../../assets/logo-light.png") : require("../../assets/logo-dark.png")}
              style={styles.logo}
              contentFit="contain"
              accessibilityLabel="One X Destiny"
            />
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(60).duration(320)} style={styles.form}>
            <Text style={[styles.h1, { color: p.ink }]} accessibilityRole="header">
              Sign in to the CRM
            </Text>
            <Text style={[styles.lede, { color: p.muted }]}>Use your team account. Guest accounts from the site don&apos;t work here.</Text>

            <Text style={[styles.label, { color: p.inkSoft }]}>Email</Text>
            <TextInput
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (error) setError(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              keyboardType="email-address"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              editable={!busy}
              placeholder="you@onexdestiny.com"
              placeholderTextColor={p.muted}
              style={field}
              accessibilityLabel="Email"
            />

            <Text style={[styles.label, { color: p.inkSoft }]}>Password</Text>
            <View>
              <TextInput
                ref={passwordRef}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (error) setError(null);
                }}
                secureTextEntry={!show}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                editable={!busy}
                style={[field, styles.passwordInput]}
                accessibilityLabel="Password"
              />
              <Pressable
                onPress={() => setShow((s) => !s)}
                accessibilityRole="button"
                accessibilityLabel={show ? "Hide password" : "Show password"}
                hitSlop={6}
                style={styles.eye}
              >
                <Icon name={show ? "eyeOff" : "eye"} size={20} color={p.muted} />
              </Pressable>
            </View>

            {/* No room is kept for a message: the form opens up only when there is one to show. */}
            <View accessibilityLiveRegion="polite">
              {error && (
                <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={styles.errorRow}>
                  <Icon name="alert" size={16} color={p.danger} />
                  <Text style={[styles.error, { color: p.danger }]}>{error}</Text>
                </Animated.View>
              )}
            </View>

            <Animated.View layout={LinearTransition.duration(220).easing(Easing.bezier(0.16, 1, 0.3, 1))}>
              <Pressable
                onPress={submit}
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{ busy, disabled: busy }}
                style={({ pressed }) => [styles.button, { backgroundColor: p.accent, opacity: pressed ? 0.85 : 1 }]}
              >
                {busy ? <ActivityIndicator color={p.onAccent} /> : <Text style={[styles.buttonText, { color: p.onAccent }]}>Sign in</Text>}
              </Pressable>
            </Animated.View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  helper: { position: "absolute", width: 1, height: 1, opacity: 0, left: -10, top: -10 },
  content: { paddingHorizontal: 24, flexGrow: 1, maxWidth: 440, width: "100%", alignSelf: "center" },
  logo: { width: 150, height: 42 },
  form: { marginTop: 40 },
  h1: { fontFamily: font.bold, fontSize: 26, letterSpacing: -0.4 },
  lede: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, marginTop: 6, marginBottom: 28 },
  label: { fontFamily: font.medium, fontSize: 13, marginBottom: 6, marginTop: 14 },
  input: { height: 52, borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, fontFamily: font.regular, fontSize: 16 },
  passwordInput: { paddingRight: 52 },
  eye: { position: "absolute", right: 6, top: 4, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  errorRow: { flexDirection: "row", gap: 8, alignItems: "flex-start", marginTop: 12 },
  error: { flex: 1, fontFamily: font.regular, fontSize: 14, lineHeight: 19 },
  button: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 20 },
  buttonText: { fontFamily: font.semibold, fontSize: 16 },
});

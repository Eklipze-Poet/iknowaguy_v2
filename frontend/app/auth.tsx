import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { Field } from "@/src/components/Field";
import { BrutalButton } from "@/src/components/BrutalButton";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";

export default function Auth() {
  const { role } = useLocalSearchParams<{ role?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { login, register, loginWithGoogle } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const roleLabel = role === "contractor" ? "CONTRACTOR" : "CLIENT";

  const submit = async () => {
    if (!email.trim() || !password.trim() || (mode === "register" && !name.trim())) {
      toast.show("Fill in all fields", "error");
      return;
    }
    setBusy(true);
    try {
      if (mode === "register") {
        await register({ name: name.trim(), email: email.trim(), password, role: role || "client" });
      } else {
        await login(email.trim(), password);
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/");
    } catch (e: any) {
      toast.show(e.message || "Something went wrong", "error");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      await loginWithGoogle(role || "client");
      router.replace("/");
    } catch (e: any) {
      toast.show(e.message || "Google sign-in failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="back-button" onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={colors.onSurfaceInverse} />
        </Pressable>
        <Text style={styles.headerTitle}>{mode === "register" ? "SIGN UP" : "LOG IN"}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>{roleLabel}</Text>
        </View>
      </View>

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.body}
        bottomOffset={20}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>
          {mode === "register" ? "CREATE YOUR\nACCOUNT" : "WELCOME\nBACK"}
        </Text>

        {mode === "register" && (
          <Field label="FULL NAME" testID="name-input" value={name} onChangeText={setName} placeholder="John Doe" />
        )}
        <Field
          label="EMAIL"
          testID="email-input"
          value={email}
          onChangeText={setEmail}
          placeholder="you@email.com"
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <Field
          label="PASSWORD"
          testID="password-input"
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          secureTextEntry
        />

        <BrutalButton
          title={mode === "register" ? "CREATE ACCOUNT" : "LOG IN"}
          onPress={submit}
          loading={busy}
          variant="primary"
          testID="submit-auth-button"
        />

        <View style={styles.divider}>
          <View style={styles.line} />
          <Text style={styles.orText}>OR</Text>
          <View style={styles.line} />
        </View>

        <BrutalButton
          title="CONTINUE WITH GOOGLE"
          onPress={google}
          variant="dark"
          testID="google-auth-button"
          icon={<Ionicons name="logo-google" size={18} color={colors.onSurfaceInverse} />}
        />

        <Pressable
          testID="toggle-auth-mode"
          onPress={() => setMode(mode === "register" ? "login" : "register")}
          style={styles.toggle}
        >
          <Text style={styles.toggleText}>
            {mode === "register" ? "ALREADY HAVE AN ACCOUNT? LOG IN" : "NEED AN ACCOUNT? SIGN UP"}
          </Text>
        </Pressable>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: {
    backgroundColor: colors.surfaceInverse,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { fontFamily: fonts.displayBold, fontSize: type.xl, color: colors.brand, letterSpacing: 1 },
  roleBadge: { borderWidth: BORDER, borderColor: colors.brand, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  roleBadgeText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.brand },
  body: { padding: spacing.lg, paddingBottom: spacing["3xl"] },
  heading: {
    fontFamily: fonts.displayBold,
    fontSize: type["3xl"],
    color: colors.onSurface,
    marginBottom: spacing.xl,
    lineHeight: 36,
  },
  divider: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginVertical: spacing.lg },
  line: { flex: 1, height: BORDER, backgroundColor: colors.border },
  orText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info },
  toggle: { marginTop: spacing.xl, alignItems: "center" },
  toggleText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, letterSpacing: 0.5, textDecorationLine: "underline" },
});

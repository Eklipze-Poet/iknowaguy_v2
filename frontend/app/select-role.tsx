import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { BrutalButton } from "@/src/components/BrutalButton";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import { COUNTIES, CATEGORIES } from "@/src/constants";

export default function SelectRole() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { setRole } = useAuth();
  const toast = useToast();

  const [role, setRoleState] = useState<"client" | "contractor" | null>(null);
  const [counties, setCounties] = useState<string[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const toggle = (arr: string[], v: string, set: (x: string[]) => void) => {
    Haptics.selectionAsync();
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  };

  const save = async () => {
    if (!role) return toast.show("Pick a role", "error");
    setBusy(true);
    try {
      await setRole(role, counties, cats);
      router.replace("/(tabs)");
    } catch (e: any) {
      toast.show(e.message || "Failed", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.lg }]}>
        <Text style={styles.title}>SET UP{"\n"}YOUR PROFILE</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.section}>I AM A...</Text>
        <View style={styles.roleRow}>
          {(["client", "contractor"] as const).map((r) => (
            <Pressable
              key={r}
              testID={`select-role-${r}`}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                setRoleState(r);
              }}
              style={[styles.roleBox, role === r && styles.roleBoxActive]}
            >
              <Ionicons
                name={r === "client" ? "hammer" : "briefcase"}
                size={28}
                color={role === r ? colors.onSurface : colors.onSurface}
              />
              <Text style={styles.roleText}>{r === "client" ? "CLIENT" : "CONTRACTOR"}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>COUNTIES</Text>
        <View style={styles.tagWrap}>
          {COUNTIES.map((c) => (
            <Pressable
              key={c}
              testID={`county-${c}`}
              onPress={() => toggle(counties, c, setCounties)}
              style={[styles.tag, counties.includes(c) && styles.tagActive]}
            >
              <Text style={[styles.tagText, counties.includes(c) && styles.tagTextActive]}>{c.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>CATEGORIES</Text>
        <View style={styles.tagWrap}>
          {CATEGORIES.map((c) => (
            <Pressable
              key={c}
              testID={`cat-${c}`}
              onPress={() => toggle(cats, c, setCats)}
              style={[styles.tag, cats.includes(c) && styles.tagActive]}
            >
              <Text style={[styles.tagText, cats.includes(c) && styles.tagTextActive]}>{c.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <BrutalButton title="CONTINUE" onPress={save} loading={busy} testID="save-role-button" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  title: { fontFamily: fonts.displayBold, fontSize: type["3xl"], color: colors.brand, lineHeight: 34 },
  body: { padding: spacing.lg, paddingBottom: spacing["3xl"] },
  section: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.info, marginBottom: spacing.md, marginTop: spacing.md },
  roleRow: { flexDirection: "row", gap: spacing.md },
  roleBox: {
    flex: 1,
    borderWidth: BORDER,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
  },
  roleBoxActive: { backgroundColor: colors.brand },
  roleText: { fontFamily: fonts.mono, fontSize: type.base, letterSpacing: 1 },
  tagWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: { borderWidth: BORDER, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  tagActive: { backgroundColor: colors.surfaceInverse },
  tagText: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.onSurface },
  tagTextActive: { color: colors.onSurfaceInverse },
  footer: { padding: spacing.lg, borderTopWidth: BORDER, borderTopColor: colors.border, backgroundColor: colors.surface },
});

import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@react-native-vector-icons/ionicons";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { BrutalButton } from "@/src/components/BrutalButton";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";

const SECTIONS = [
  {
    t: "INDEPENDENT PARTIES",
    b: "I Know A Guy is only a listing platform that connects clients with independent contractors. Contractors are NOT employees, agents, or partners of I Know A Guy.",
  },
  {
    t: "NOT RESPONSIBLE FOR PROBLEMS",
    b: "I Know A Guy is NOT responsible for any problems, disputes, damages, injuries, delays, poor workmanship, no-shows, theft, or losses that happen between a client and a contractor. Any agreement is strictly between the two of you, and you hire and work at your own risk.",
  },
  {
    t: "DISPUTES BETWEEN USERS",
    b: "If a problem arises, you must resolve it directly with the other party. I Know A Guy does not mediate, arbitrate, guarantee, refund, or take sides in any dispute, and is not liable for the actions or conduct of any user.",
  },
  {
    t: "YOUR RESPONSIBILITY",
    b: "Verify licenses, insurance, and references before hiring. Inspect completed work before confirming. Keep your own records and communicate through the app where possible.",
  },
  {
    t: "PAYMENTS & 10% FEE",
    b: "I Know A Guy charges a 10% service fee after a job is completed. The remaining 90% is paid directly between the client and contractor. The platform does not process, hold, or guarantee that 90%.",
  },
  {
    t: "YOUR RIGHTS",
    b: "You may decline any bid, cancel before accepting, rate every completed job honestly, control your data, and request account deletion at any time.",
  },
];

export default function Terms() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const viewOnly = mode === "view";
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { acceptTerms } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    setBusy(true);
    try {
      await acceptTerms();
      router.replace("/walkthrough");
    } catch (e: any) {
      toast.show(e.message || "Failed", "error");
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        {viewOnly && (
          <Pressable testID="terms-back" onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={colors.onSurfaceInverse} />
          </Pressable>
        )}
        <Text style={styles.headerTitle}>TERMS & YOUR RIGHTS</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body} testID="terms-scroll">
        <View style={styles.warn}>
          <Ionicons name="warning" size={18} color={colors.onSurface} />
          <Text style={styles.warnText}>PLEASE READ BEFORE USING I KNOW A GUY</Text>
        </View>
        {SECTIONS.map((s, i) => (
          <View key={s.t} style={styles.block}>
            <Text style={styles.blockNum}>{String(i + 1).padStart(2, "0")}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.blockTitle}>{s.t}</Text>
              <Text style={styles.blockBody}>{s.b}</Text>
            </View>
          </View>
        ))}
        <Text style={styles.foot}>By continuing you agree to these terms and confirm I Know A Guy is not liable for any work performed.</Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {viewOnly ? (
          <BrutalButton title="CLOSE" variant="dark" onPress={() => router.back()} testID="terms-close-button" />
        ) : (
          <BrutalButton title="I AGREE & CONTINUE" onPress={accept} loading={busy} testID="accept-terms-button" />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontFamily: fonts.mono, fontSize: type.base, color: colors.brand, letterSpacing: 1 },
  body: { padding: spacing.lg, paddingBottom: spacing["3xl"] },
  warn: { flexDirection: "row", gap: spacing.sm, alignItems: "center", backgroundColor: colors.brand, borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.lg },
  warnText: { flex: 1, fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, letterSpacing: 0.5 },
  block: { flexDirection: "row", gap: spacing.md, borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.md },
  blockNum: { fontFamily: fonts.displayBold, fontSize: type.xl, color: colors.onSurface },
  blockTitle: { fontFamily: fonts.displayBold, fontSize: type.base, color: colors.onSurface, letterSpacing: 1, marginBottom: 4 },
  blockBody: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, lineHeight: 19 },
  foot: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info, marginTop: spacing.sm, lineHeight: 18 },
  footer: { padding: spacing.lg, borderTopWidth: BORDER, borderTopColor: colors.border, backgroundColor: colors.surface },
});

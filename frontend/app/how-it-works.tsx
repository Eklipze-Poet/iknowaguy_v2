import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";

const CLIENT = [
  { icon: "create", t: "POST YOUR JOB", b: "Describe the work, choose Home or Auto, set a budget and county, and decide how long bidding stays open." },
  { icon: "pricetags", t: "COMPARE BIDS", b: "Contractors bid on your job. Higher-rated pros appear at the top of the list." },
  { icon: "chatbubbles", t: "CHAT & ACCEPT", b: "Message any bidder to work out details, then accept the bid you want." },
  { icon: "camera", t: "REVIEW THE PROOF", b: "The contractor completes the work and uploads before & after photos." },
  { icon: "checkmark-done", t: "CONFIRM COMPLETE", b: "Once you're happy, confirm the job is done. This unlocks payment and ratings." },
  { icon: "cash", t: "PAY THE 10% FEE", b: "After completion, I Know A Guy collects a 10% service fee. You pay the contractor their 90% directly." },
  { icon: "star", t: "RATE THE WORK", b: "Leave an honest rating so great contractors get more jobs." },
];

const CONTRACTOR = [
  { icon: "search", t: "FIND WORK", b: "Browse open jobs across your Arkansas counties, filtered by Home or Auto." },
  { icon: "hammer", t: "PLACE A BID", b: "Send your price, ETA and pitch before the client's bidding window closes." },
  { icon: "chatbubbles", t: "CHAT WITH CLIENTS", b: "Answer questions and win the job. Strong reviews push you to the top." },
  { icon: "construct", t: "DO THE WORK", b: "Complete the job and upload before & after photos as proof." },
  { icon: "checkmark-done", t: "GET CONFIRMED", b: "The client reviews your photos and confirms the job is complete." },
  { icon: "cash", t: "KEEP 90%", b: "You're paid your 90% directly by the client. I Know A Guy's 10% fee is charged to the client after completion." },
  { icon: "star", t: "BUILD YOUR RATING", b: "Every 5-star job lifts you higher in future bid lists." },
];

export default function HowItWorks() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [tab, setTab] = useState<"client" | "contractor">("client");
  const steps = tab === "client" ? CLIENT : CONTRACTOR;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="hiw-back" onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={colors.onSurfaceInverse} />
        </Pressable>
        <Text style={styles.headerTitle}>HOW IT WORKS</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.toggle}>
        {(["client", "contractor"] as const).map((t) => (
          <Pressable
            key={t}
            testID={`hiw-tab-${t}`}
            onPress={() => { Haptics.selectionAsync(); setTab(t); }}
            style={[styles.toggleBtn, tab === t && styles.toggleActive]}
          >
            <Text style={[styles.toggleText, tab === t && styles.toggleTextActive]}>
              {t === "client" ? "FOR CLIENTS" : "FOR CONTRACTORS"}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body} testID="hiw-scroll">
        {steps.map((s, i) => (
          <View key={s.t} style={styles.step}>
            <View style={styles.stepIcon}>
              <Ionicons name={s.icon as any} size={22} color={colors.onSurface} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepTitle}>{String(i + 1).padStart(2, "0")} · {s.t}</Text>
              <Text style={styles.stepBody}>{s.b}</Text>
            </View>
          </View>
        ))}
        <View style={styles.feeCard}>
          <Ionicons name="cash-outline" size={18} color={colors.onSurface} />
          <Text style={styles.feeText}>I Know A Guy earns a 10% service fee, collected only after a job is completed. Contractors always keep the other 90%.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontFamily: fonts.mono, fontSize: type.base, color: colors.brand, letterSpacing: 1 },
  toggle: { flexDirection: "row", borderBottomWidth: BORDER, borderColor: colors.border },
  toggleBtn: { flex: 1, paddingVertical: spacing.md, alignItems: "center", backgroundColor: colors.surface, borderRightWidth: BORDER, borderColor: colors.border },
  toggleActive: { backgroundColor: colors.brand },
  toggleText: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.info },
  toggleTextActive: { color: colors.onSurface },
  body: { padding: spacing.lg, paddingBottom: spacing["3xl"] },
  step: { flexDirection: "row", gap: spacing.md, borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.md },
  stepIcon: { width: 44, height: 44, borderWidth: BORDER, borderColor: colors.border, backgroundColor: colors.brandTertiary, alignItems: "center", justifyContent: "center" },
  stepTitle: { fontFamily: fonts.displayBold, fontSize: type.base, color: colors.onSurface, letterSpacing: 0.5, marginBottom: 4 },
  stepBody: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, lineHeight: 19 },
  feeCard: { flexDirection: "row", gap: spacing.sm, borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, backgroundColor: colors.brand, marginTop: spacing.sm },
  feeText: { flex: 1, fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, lineHeight: 18 },
});

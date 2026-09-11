import React, { useState } from "react";
import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import Ionicons from "@react-native-vector-icons/ionicons";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { BrutalButton } from "@/src/components/BrutalButton";
import { useAuth } from "@/src/context/AuthContext";

const CLIENT_STEPS = [
  { icon: "create", t: "POST YOUR JOB", b: "Describe the work, pick Home or Auto, set your budget and county, and choose how long bidding stays open." },
  { icon: "pricetags", t: "COMPARE BIDS", b: "Contractors send bids. Highly-rated pros rise to the top so you can pick with confidence." },
  { icon: "chatbubbles", t: "CHAT & ACCEPT", b: "Message any bidder to sort out details, then accept the bid you like best." },
  { icon: "camera", t: "SEE THE PROOF", b: "The contractor does the work and uploads before & after photos so you can review the result." },
  { icon: "checkmark-done", t: "CONFIRM & PAY 10%", b: "Confirm the job is complete, leave a rating, and pay the 10% service fee — the contractor is paid their 90% directly." },
];

const CONTRACTOR_STEPS = [
  { icon: "search", t: "FIND WORK", b: "Browse open jobs in your Arkansas counties, filtered by Home or Auto." },
  { icon: "hammer", t: "PLACE A BID", b: "Send your price, ETA and a short pitch before the client's bidding window closes." },
  { icon: "chatbubbles", t: "CHAT WITH CLIENTS", b: "Answer questions and win the job. Great reviews push you to the top of every list." },
  { icon: "camera", t: "SHOW YOUR WORK", b: "Upload before & after photos so clients can see the quality you deliver." },
  { icon: "cash", t: "GET PAID", b: "You keep 90% of every accepted bid, paid to you directly. I Know A Guy only takes its 10% fee after the client confirms the job is done." },
];

export default function Walkthrough() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [i, setI] = useState(0);

  const steps = user?.role === "contractor" ? CONTRACTOR_STEPS : CLIENT_STEPS;
  const step = steps[i];
  const last = i === steps.length - 1;

  const finish = () => {
    if (mode === "view") router.back();
    else router.replace("/(tabs)");
  };

  return (
    <View style={styles.container}>
      <View style={[styles.top, { paddingTop: insets.top + spacing.lg }]}>
        <Text style={styles.brand}>I KNOW A GUY</Text>
        <Text style={styles.role}>{user?.role === "contractor" ? "CONTRACTOR GUIDE" : "CLIENT GUIDE"}</Text>
      </View>

      <View style={styles.center}>
        <View style={[styles.iconBox, { width: width * 0.4, height: width * 0.4 }]}>
          <Ionicons name={step.icon as any} size={width * 0.18} color={colors.onSurface} />
        </View>
        <Text style={styles.stepNum}>STEP {i + 1} / {steps.length}</Text>
        <Text style={styles.stepTitle}>{step.t}</Text>
        <Text style={styles.stepBody}>{step.b}</Text>
      </View>

      <View style={styles.dots}>
        {steps.map((_, idx) => (
          <View key={idx} style={[styles.dot, idx === i && styles.dotActive]} />
        ))}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {!last ? (
          <View style={styles.footerRow}>
            <BrutalButton title="SKIP" variant="outline" small onPress={finish} testID="walkthrough-skip" style={{ flex: 1 }} />
            <BrutalButton title="NEXT" onPress={() => setI(i + 1)} testID="walkthrough-next" style={{ flex: 2 }} />
          </View>
        ) : (
          <BrutalButton title={mode === "view" ? "DONE" : "GET STARTED"} onPress={finish} testID="walkthrough-done" />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.brand },
  top: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  brand: { fontFamily: fonts.displayBold, fontSize: type["2xl"], color: colors.onSurface, letterSpacing: 2 },
  role: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, marginTop: 2 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xl, gap: spacing.md },
  iconBox: { borderWidth: BORDER, borderColor: colors.border, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  stepNum: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, marginTop: spacing.lg },
  stepTitle: { fontFamily: fonts.displayBold, fontSize: type["3xl"], color: colors.onSurface, textAlign: "center" },
  stepBody: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface, textAlign: "center", lineHeight: 22 },
  dots: { flexDirection: "row", justifyContent: "center", gap: spacing.sm, marginBottom: spacing.lg },
  dot: { width: 10, height: 10, borderWidth: BORDER, borderColor: colors.border, backgroundColor: colors.brand },
  dotActive: { backgroundColor: colors.surfaceInverse },
  footer: { padding: spacing.lg, borderTopWidth: BORDER, borderTopColor: colors.border, backgroundColor: colors.brand },
  footerRow: { flexDirection: "row", gap: spacing.md },
});

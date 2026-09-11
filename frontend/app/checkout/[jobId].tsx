import React, { useState, useEffect } from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { BrutalButton } from "@/src/components/BrutalButton";
import { useToast } from "@/src/components/Toast";
import { api } from "@/src/api";
import { money } from "@/src/constants";

type Quote = {
  job_id: string;
  job_title: string;
  contractor_name: string;
  amount_cents: number;
  platform_fee_cents: number;
  contractor_owed_cents: number;
  platform_fee_pct: number;
};

export default function Checkout() {
  const { jobId } = useLocalSearchParams<{ jobId: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);

  useEffect(() => {
    api
      .get<Quote>(`/jobs/${jobId}/payment-quote`)
      .then(setQuote)
      .catch((e) => toast.show(e.message || "Failed to load", "error"))
      .finally(() => setLoading(false));
  }, [jobId]);

  const pay = async () => {
    setPaying(true);
    try {
      await api.post(`/jobs/${jobId}/pay`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setPaid(true);
    } catch (e: any) {
      toast.show(e.message || "Payment failed", "error");
    } finally {
      setPaying(false);
    }
  };

  if (loading || !quote) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={colors.onSurface} />
      </View>
    );
  }

  if (paid) {
    return (
      <View style={styles.successWrap}>
        <View style={styles.successBox}>
          <Ionicons name="checkmark-done" size={48} color={colors.onSurface} />
          <Text style={styles.successTitle}>PAYMENT{"\n"}CONFIRMED</Text>
          <Text style={styles.successSub}>{money(quote.platform_fee_cents)} SERVICE FEE PAID</Text>
          <View style={styles.successRow}>
            <Text style={styles.successLabel}>JOB TOTAL</Text>
            <Text style={styles.successVal}>{money(quote.amount_cents)}</Text>
          </View>
          <View style={styles.successRow}>
            <Text style={styles.successLabel}>PAY CONTRACTOR DIRECT</Text>
            <Text style={styles.successVal}>{money(quote.contractor_owed_cents)}</Text>
          </View>
        </View>
        <BrutalButton title="BACK TO JOB" variant="dark" onPress={() => router.replace(`/job/${jobId}`)} testID="checkout-done-button" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={styles.headerTitle}>CHECKOUT</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.receipt}>
          <Text style={styles.receiptTitle}>I KNOW A GUY</Text>
          <Text style={styles.receiptMeta}>JOB: {quote.job_title.toUpperCase()}</Text>
          <Text style={styles.receiptMeta}>CONTRACTOR: {(quote.contractor_name || "").toUpperCase()}</Text>

          <View style={styles.dashed} />

          <View style={styles.successBadge}>
            <Ionicons name="checkmark-circle" size={14} color={colors.onSurface} />
            <Text style={styles.successBadgeText}>JOB COMPLETE</Text>
          </View>

          <View style={styles.dashed} />

          <LineItem label="JOB TOTAL" value={money(quote.amount_cents)} />
          <LineItem label="CONTRACTOR — PAID DIRECT (90%)" value={money(quote.contractor_owed_cents)} muted />

          <View style={styles.dashed} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>I KNOW A GUY FEE ({quote.platform_fee_pct}%)</Text>
            <Text style={styles.totalValue}>{money(quote.platform_fee_cents)}</Text>
          </View>
        </View>

        <View style={styles.note}>
          <Ionicons name="lock-closed" size={14} color={colors.onSurface} />
          <Text style={styles.noteText}>The job is complete. Pay the I Know A Guy 10% service fee here; pay your contractor their 90% directly.</Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <BrutalButton title={`PAY 10% FEE · ${money(quote.platform_fee_cents)}`} onPress={pay} loading={paying} testID="confirm-payment-button" />
      </View>
    </View>
  );
}

function LineItem({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <View style={styles.line}>
      <Text style={[styles.lineLabel, muted && { color: colors.info }]}>{label}</Text>
      <Text style={[styles.lineValue, muted && { color: colors.info }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  headerTitle: { fontFamily: fonts.displayBold, fontSize: type.xl, color: colors.brand, letterSpacing: 2 },
  body: { padding: spacing.lg },
  receipt: { borderWidth: BORDER, borderColor: colors.border, padding: spacing.lg, backgroundColor: colors.surface },
  receiptTitle: { fontFamily: fonts.displayBold, fontSize: type.xl, color: colors.onSurface, textAlign: "center" },
  receiptMeta: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info, marginTop: spacing.xs },
  dashed: { borderBottomWidth: BORDER, borderColor: colors.border, borderStyle: "dashed", marginVertical: spacing.md },
  line: { flexDirection: "row", justifyContent: "space-between", marginVertical: spacing.xs },
  lineLabel: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface },
  lineValue: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  totalLabel: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface, alignSelf: "center" },
  totalValue: { fontFamily: fonts.displayBold, fontSize: type["4xl"], color: colors.onSurface },
  successBadge: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "center", borderWidth: BORDER, borderColor: colors.border, paddingHorizontal: spacing.sm, paddingVertical: 3, backgroundColor: colors.success },
  successBadgeText: { fontFamily: fonts.mono, fontSize: 10, color: colors.onSurface, letterSpacing: 1 },
  note: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", marginTop: spacing.lg, padding: spacing.md, borderWidth: BORDER, borderColor: colors.border, backgroundColor: colors.brandTertiary },
  noteText: { flex: 1, fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, lineHeight: 18 },
  footer: { padding: spacing.lg, borderTopWidth: BORDER, borderTopColor: colors.border, backgroundColor: colors.surface },
  successWrap: { flex: 1, backgroundColor: colors.brand, padding: spacing.lg, justifyContent: "center", gap: spacing.xl },
  successBox: { borderWidth: BORDER, borderColor: colors.border, backgroundColor: colors.surface, padding: spacing.xl, alignItems: "center", gap: spacing.sm },
  successTitle: { fontFamily: fonts.displayBold, fontSize: type["3xl"], color: colors.onSurface, textAlign: "center", lineHeight: 34, marginTop: spacing.sm },
  successSub: { fontFamily: fonts.mono, fontSize: type.lg, color: colors.onSurface, marginBottom: spacing.md },
  successRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", borderTopWidth: BORDER, borderColor: colors.border, borderStyle: "dashed", paddingTop: spacing.sm },
  successLabel: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info },
  successVal: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface },
});

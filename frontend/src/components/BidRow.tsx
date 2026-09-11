import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";
import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { STATUS_LABEL, dollars } from "@/src/constants";

const BID_STATUS_COLOR: Record<string, string> = {
  pending: colors.warning,
  accepted: colors.success,
  rejected: colors.error,
};

export function BidRow({
  jobTitle,
  jobStatus,
  amount,
  bidStatus,
  onPress,
}: {
  jobTitle: string;
  jobStatus: string;
  amount: number;
  bidStatus: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={`my-bid-${jobTitle}`}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceSecondary }]}
    >
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Text style={styles.title} numberOfLines={1}>{jobTitle}</Text>
        <Text style={styles.meta}>JOB: {STATUS_LABEL[jobStatus] ?? jobStatus.toUpperCase()}</Text>
        <View style={[styles.badge, { backgroundColor: BID_STATUS_COLOR[bidStatus] ?? colors.info }]}>
          <Text style={styles.badgeText}>BID {bidStatus.toUpperCase()}</Text>
        </View>
      </View>
      <View style={styles.right}>
        <Text style={styles.amount}>{dollars(amount)}</Text>
        <Ionicons name="arrow-forward" size={16} color={colors.onSurface} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: BORDER,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
    gap: spacing.md,
  },
  title: { fontFamily: fonts.displayBold, fontSize: type.lg, color: colors.onSurface },
  meta: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info },
  badge: { alignSelf: "flex-start", borderWidth: BORDER, borderColor: colors.border, paddingHorizontal: spacing.sm, paddingVertical: 2, marginTop: 2 },
  badgeText: { fontFamily: fonts.mono, fontSize: 10, color: colors.onSurface },
  right: { alignItems: "flex-end", gap: spacing.sm },
  amount: { fontFamily: fonts.mono, fontSize: type.lg, color: colors.onSurface },
});

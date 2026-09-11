import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";
import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { CATEGORY_META, STATUS_LABEL, dollars, timeLeft } from "@/src/constants";

export type Job = {
  job_id: string;
  title: string;
  description: string;
  category: string;
  county: string;
  budget: number;
  location?: string;
  status: string;
  client_name?: string;
  contractor_name?: string | null;
  accepted_amount?: number | null;
  bid_count: number;
  bid_days?: number | null;
  bid_close_at?: string | null;
  bids_open?: boolean;
  before_photos?: { path: string; uploaded_at: string }[];
  after_photos?: { path: string; uploaded_at: string }[];
  created_at: string;
};

const STATUS_COLOR: Record<string, string> = {
  open: colors.brand,
  assigned: colors.warning,
  paid: colors.success,
  completed: colors.surfaceInverse,
};

export function JobCard({ job, onPress }: { job: Job; onPress: () => void }) {
  const meta = CATEGORY_META[job.category] ?? { label: job.category, icon: "cube" };
  return (
    <Pressable
      testID={`job-card-${job.job_id}`}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.tag}>
          <Ionicons name={job.category === "Auto" ? "car-sport" : "home"} size={13} color={colors.onSurface} />
          <Text style={styles.tagText}>{meta.label}</Text>
        </View>
        <View style={[styles.statusTag, { backgroundColor: STATUS_COLOR[job.status] ?? colors.info }]}>
          <Text
            style={[
              styles.statusText,
              { color: job.status === "completed" ? colors.onSurfaceInverse : colors.onSurface },
            ]}
          >
            {STATUS_LABEL[job.status] ?? job.status.toUpperCase()}
          </Text>
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {job.title}
      </Text>

      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>COUNTY:</Text>
        <Text style={styles.metaValue}>{job.county.toUpperCase()}</Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>BUDGET:</Text>
        <Text style={styles.metaValue}>{dollars(job.budget)}</Text>
      </View>
      {job.status === "open" && !!job.bid_close_at && (
        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>CLOSES:</Text>
          <Text style={[styles.metaValue, { color: job.bids_open === false ? colors.error : colors.onSurface }]}>
            {timeLeft(job.bid_close_at)}
          </Text>
        </View>
      )}

      <View style={styles.footer}>
        <Text style={styles.bids}>{job.bid_count} BID{job.bid_count === 1 ? "" : "S"}</Text>
        <Ionicons name="arrow-forward" size={16} color={colors.onSurface} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: BORDER,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  pressed: { backgroundColor: colors.surfaceSecondary },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: BORDER,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    backgroundColor: colors.surfaceSecondary,
  },
  tagText: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1 },
  statusTag: {
    borderWidth: BORDER,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  statusText: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 0.5 },
  title: { fontFamily: fonts.displayBold, fontSize: type["2xl"], color: colors.onSurface, marginTop: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  metaLabel: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info, width: 72 },
  metaValue: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: BORDER,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  bids: { fontFamily: fonts.mono, fontSize: type.base, letterSpacing: 1 },
});

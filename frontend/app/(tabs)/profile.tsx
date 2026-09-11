import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Image } from "expo-image";
import Ionicons from "@react-native-vector-icons/ionicons";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { BrutalButton } from "@/src/components/BrutalButton";
import { Stars } from "@/src/components/Stars";
import { useAuth } from "@/src/context/AuthContext";
import { api } from "@/src/api";
import { money } from "@/src/constants";

export default function Profile() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [earnings, setEarnings] = useState<{ total_earned_cents: number; jobs_paid: number } | null>(null);

  useEffect(() => {
    if (user?.role === "contractor") {
      api.get<{ total_earned_cents: number; jobs_paid: number }>("/my/earnings").then(setEarnings).catch(() => {});
    }
  }, [user?.role]);

  const doLogout = async () => {
    await logout();
    router.replace("/welcome");
  };

  if (!user) return null;
  const initials = (user.name || user.email).slice(0, 2).toUpperCase();

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.lg }]}>
        <View style={styles.avatarRow}>
          {user.picture ? (
            <Image source={{ uri: user.picture }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{user.name || "USER"}</Text>
            <Text style={styles.email} numberOfLines={1}>{user.email}</Text>
            <View style={styles.roleBadge}>
              <Text style={styles.roleText}>{user.role?.toUpperCase()}</Text>
            </View>
            <View style={styles.ratingRow}>
              <Stars value={user.rating} size={14} />
              <Text style={styles.ratingText}>
                {user.rating_count > 0 ? `${user.rating} (${user.rating_count})` : "NO RATINGS YET"}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {user.role === "contractor" && (
          <View style={styles.statRow}>
            <Stat label="EARNED" value={money(earnings?.total_earned_cents ?? 0)} />
            <Stat label="JOBS DONE" value={String(user.jobs_done ?? 0)} />
          </View>
        )}

        <Section title="COUNTIES">
          <TagList items={user.counties.length ? user.counties : ["NONE SET"]} />
        </Section>
        <Section title="CATEGORIES">
          <TagList items={user.categories.length ? user.categories : ["NONE SET"]} />
        </Section>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={18} color={colors.onSurface} />
          <Text style={styles.infoText}>
            I Know A Guy collects a 10% service fee on every completed job. Contractors receive 90% of the accepted bid.
          </Text>
        </View>

        <BrutalButton title="HOW IT WORKS" variant="primary" onPress={() => router.push("/how-it-works")} testID="how-it-works-button" style={{ marginTop: spacing.lg }} icon={<Ionicons name="help-circle" size={18} color={colors.onSurface} />} />
        <BrutalButton title="TERMS & YOUR RIGHTS" variant="outline" onPress={() => router.push("/terms?mode=view")} testID="terms-button" style={{ marginTop: spacing.md }} icon={<Ionicons name="document-text" size={18} color={colors.onSurface} />} />
        <BrutalButton title="EDIT PROFILE" variant="outline" onPress={() => router.push("/select-role")} testID="edit-profile-button" style={{ marginTop: spacing.md }} />
        <BrutalButton title="LOG OUT" variant="dark" onPress={doLogout} testID="logout-button" style={{ marginTop: spacing.md }} />
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: spacing.lg }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}
function TagList({ items }: { items: string[] }) {
  return (
    <View style={styles.tagWrap}>
      {items.map((i) => (
        <View key={i} style={styles.tag}>
          <Text style={styles.tagText}>{i.toUpperCase()}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, borderBottomWidth: BORDER, borderBottomColor: colors.brand },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { width: 64, height: 64, borderWidth: BORDER, borderColor: colors.brand, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.displayBold, fontSize: type.xl, color: colors.onSurface },
  name: { fontFamily: fonts.displayBold, fontSize: type.xl, color: colors.brand },
  email: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurfaceInverse },
  roleBadge: { alignSelf: "flex-start", borderWidth: BORDER, borderColor: colors.brand, paddingHorizontal: spacing.sm, paddingVertical: 2, marginTop: spacing.xs },
  roleText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.brand },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.sm, backgroundColor: colors.brand, alignSelf: "flex-start", paddingHorizontal: spacing.sm, paddingVertical: 4, borderWidth: BORDER, borderColor: colors.border },
  ratingText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface },
  body: { padding: spacing.lg, paddingBottom: 120 },
  statRow: { flexDirection: "row", gap: spacing.md },
  stat: { flex: 1, borderWidth: BORDER, borderColor: colors.border, padding: spacing.lg, backgroundColor: colors.brandTertiary },
  statValue: { fontFamily: fonts.displayBold, fontSize: type["2xl"], color: colors.onSurface },
  statLabel: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info, marginTop: 2 },
  sectionTitle: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.info, marginBottom: spacing.sm },
  tagWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tag: { borderWidth: BORDER, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surfaceSecondary },
  tagText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface },
  infoBox: { flexDirection: "row", gap: spacing.sm, borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, marginTop: spacing.xl, backgroundColor: colors.brandTertiary },
  infoText: { flex: 1, fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, lineHeight: 18 },
});

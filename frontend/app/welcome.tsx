import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { colors, fonts, spacing, type, BORDER } from "@/src/theme";

const HERO_CLIENT =
  "https://images.pexels.com/photos/8829877/pexels-photo-8829877.jpeg?auto=compress&cs=tinysrgb&w=1200";
const HERO_CONTRACTOR =
  "https://images.pexels.com/photos/7006670/pexels-photo-7006670.jpeg?auto=compress&cs=tinysrgb&w=1200";

function Panel({
  image,
  title,
  subtitle,
  icon,
  onPress,
  testID,
}: {
  image: string;
  title: string;
  subtitle: string;
  icon: any;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      style={({ pressed }) => [styles.panel, pressed && { opacity: 0.92 }]}
    >
      <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={["rgba(0,0,0,0.25)", "rgba(0,0,0,0.85)"]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.panelContent}>
        <Ionicons name={icon} size={34} color={colors.brand} />
        <Text style={styles.panelTitle}>{title}</Text>
        <View style={styles.panelCta}>
          <Text style={styles.panelSub}>{subtitle}</Text>
          <Ionicons name="arrow-forward" size={18} color={colors.onSurface} />
        </View>
      </View>
    </Pressable>
  );
}

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.lg }]}>
        <Text style={styles.brand}>I KNOW A GUY</Text>
        <Text style={styles.tagline}>ARKANSAS HOME + AUTO CONTRACTOR MARKETPLACE</Text>
      </View>

      <Panel
        testID="role-client-panel"
        image={HERO_CLIENT}
        icon="hammer"
        title={"I NEED\nWORK DONE"}
        subtitle="POST A JOB · GET BIDS"
        onPress={() => router.push("/auth?role=client")}
      />
      <Panel
        testID="role-contractor-panel"
        image={HERO_CONTRACTOR}
        icon="briefcase"
        title={"I WANT\nTO BID"}
        subtitle="FIND WORK · EARN"
        onPress={() => router.push("/auth?role=contractor")}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surfaceInverse },
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, backgroundColor: colors.surfaceInverse },
  brand: { fontFamily: fonts.displayBold, fontSize: type["3xl"], color: colors.brand, letterSpacing: 2 },
  tagline: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurfaceInverse, letterSpacing: 1, marginTop: 4 },
  panel: { flex: 1, borderTopWidth: BORDER, borderColor: colors.brand, justifyContent: "flex-end" },
  panelContent: { padding: spacing.xl, gap: spacing.sm },
  panelTitle: { fontFamily: fonts.displayBold, fontSize: type["4xl"], color: colors.onSurfaceInverse, lineHeight: 42 },
  panelCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.brand,
    borderWidth: BORDER,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
  },
  panelSub: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface, letterSpacing: 1 },
});

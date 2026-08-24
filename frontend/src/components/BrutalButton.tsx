import React from "react";
import { Text, Pressable, StyleSheet, ActivityIndicator, View, ViewStyle, TextStyle } from "react-native";
import * as Haptics from "expo-haptics";
import { colors, fonts, spacing, type, BORDER } from "@/src/theme";

type Props = {
  title: string;
  onPress: () => void;
  variant?: "primary" | "dark" | "outline";
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  testID?: string;
  style?: ViewStyle;
  small?: boolean;
};

export function BrutalButton({
  title,
  onPress,
  variant = "primary",
  loading,
  disabled,
  icon,
  testID,
  style,
  small,
}: Props) {
  const bg =
    variant === "primary" ? colors.brand : variant === "dark" ? colors.surfaceInverse : colors.surface;
  const fg = variant === "dark" ? colors.onSurfaceInverse : colors.onSurface;

  const handle = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      onPress={handle}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, paddingVertical: small ? spacing.md : spacing.lg },
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text style={[styles.label, { color: fg, fontSize: small ? type.base : type.lg }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderWidth: BORDER,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  pressed: { transform: [{ translateX: 2 }, { translateY: 2 }], opacity: 0.9 },
  disabled: { opacity: 0.4 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  label: {
    fontFamily: fonts.mono,
    letterSpacing: 1,
    textTransform: "uppercase" as TextStyle["textTransform"],
  },
});

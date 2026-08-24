import React from "react";
import { View, Text, TextInput, StyleSheet, TextInputProps } from "react-native";
import { colors, fonts, spacing, type, BORDER } from "@/src/theme";

type Props = TextInputProps & { label: string; testID?: string };

export function Field({ label, testID, style, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={testID}
        placeholderTextColor={colors.info}
        style={[styles.input, style]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, marginBottom: spacing.lg },
  label: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.onSurface },
  input: {
    borderWidth: BORDER,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontFamily: fonts.mono,
    fontSize: type.lg,
    color: colors.onSurface,
  },
});

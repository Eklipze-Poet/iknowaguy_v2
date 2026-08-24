import React from "react";
import { ScrollView, Pressable, Text, StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { colors, fonts, spacing, type, BORDER } from "@/src/theme";

type Props = {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  testIDPrefix?: string;
};

export function ChipRow({ options, value, onChange, testIDPrefix = "chip" }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      style={styles.row}
    >
      {options.map((opt) => {
        const active = opt === value;
        return (
          <Pressable
            key={opt}
            testID={`${testIDPrefix}-${opt}`}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(opt);
            }}
            style={[styles.chip, active ? styles.chipActive : styles.chipInactive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.toUpperCase()}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexGrow: 0, height: 56 },
  content: { gap: spacing.sm, paddingHorizontal: spacing.lg, alignItems: "center" },
  chip: {
    height: 36,
    flexShrink: 0,
    borderWidth: BORDER,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.surfaceInverse },
  chipInactive: { backgroundColor: colors.surface },
  chipText: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.onSurface },
  chipTextActive: { color: colors.onSurfaceInverse },
});

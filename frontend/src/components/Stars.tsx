import React from "react";
import { View, Pressable } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";
import { colors } from "@/src/theme";

export function Stars({
  value,
  size = 16,
  onChange,
  testID,
}: {
  value: number;
  size?: number;
  onChange?: (v: number) => void;
  testID?: string;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }} testID={testID}>
      {[1, 2, 3, 4, 5].map((i) => {
        const filled = i <= Math.round(value);
        const star = (
          <Ionicons name={filled ? "star" : "star-outline"} size={size} color={colors.onSurface} />
        );
        if (!onChange) return <View key={i}>{star}</View>;
        return (
          <Pressable
            key={i}
            testID={`${testID}-star-${i}`}
            hitSlop={6}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(i);
            }}
          >
            {star}
          </Pressable>
        );
      })}
    </View>
  );
}

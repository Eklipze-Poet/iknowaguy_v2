import React, { createContext, useContext, useCallback, useState, useRef } from "react";
import { Text, StyleSheet, Animated, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, spacing, type, BORDER } from "@/src/theme";

type ToastType = "success" | "error" | "info";
type ToastCtx = { show: (msg: string, type?: ToastType) => void };

const Ctx = createContext<ToastCtx | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState("");
  const [type, setType] = useState<ToastType>("info");
  const opacity = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();

  const show = useCallback(
    (m: string, t: ToastType = "info") => {
      setMsg(m);
      setType(t);
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.delay(2400),
        Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }),
      ]).start();
    },
    [opacity]
  );

  const bg = type === "error" ? colors.error : type === "success" ? colors.success : colors.surfaceInverse;
  const fg = type === "info" ? colors.onSurfaceInverse : colors.onError;

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={[styles.wrap, { top: insets.top + spacing.md, opacity }]}
      >
        <View style={[styles.toast, { backgroundColor: bg }]}>
          <Text testID="toast-message" style={[styles.text, { color: fg }]} numberOfLines={2}>
            {msg}
          </Text>
        </View>
      </Animated.View>
    </Ctx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useToast must be inside ToastProvider");
  return ctx;
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: spacing.lg, right: spacing.lg, zIndex: 9999 },
  toast: { borderWidth: BORDER, borderColor: colors.border, padding: spacing.md },
  text: { fontFamily: fonts.mono, fontSize: type.base, letterSpacing: 0.5 },
});

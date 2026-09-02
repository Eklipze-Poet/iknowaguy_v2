import React from "react";
import { View, Pressable, Text, StyleSheet } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";

const ICONS: Record<string, any> = {
  index: "grid",
  activity: "layers",
  messages: "chatbubbles",
  profile: "person",
};
const LABELS: Record<string, string> = {
  index: "FEED",
  activity: "ACTIVITY",
  messages: "CHATS",
  profile: "PROFILE",
};

function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom || spacing.sm }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        return (
          <Pressable
            key={route.key}
            testID={`tab-${route.name}`}
            style={styles.tab}
            onPress={() => {
              Haptics.selectionAsync();
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
          >
            <View style={[styles.iconWrap, focused && styles.iconWrapActive]}>
              <Ionicons
                name={ICONS[route.name]}
                size={20}
                color={focused ? colors.onSurface : colors.onSurfaceInverse}
              />
            </View>
            <Text style={[styles.label, { color: focused ? colors.brand : colors.info }]}>
              {LABELS[route.name]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="messages" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    backgroundColor: colors.surfaceInverse,
    borderTopWidth: BORDER,
    borderTopColor: colors.brand,
    paddingTop: spacing.sm,
  },
  tab: { flex: 1, alignItems: "center", gap: 4 },
  iconWrap: {
    width: 40,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: BORDER,
    borderColor: "transparent",
  },
  iconWrapActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  label: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1 },
});

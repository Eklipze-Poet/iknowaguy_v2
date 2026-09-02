import React, { useState, useCallback } from "react";
import { View, Text, FlatList, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { api } from "@/src/api";

type Convo = {
  job_id: string;
  job_title: string;
  job_status: string;
  contractor_id: string;
  counterpart_id: string;
  counterpart_name: string;
  last_message: string | null;
  last_at: string;
};

export default function Messages() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [convos, setConvos] = useState<Convo[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setConvos(await api.get<Convo[]>("/conversations"));
    } catch {
      setConvos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={styles.title}>MESSAGES</Text>
        <Text style={styles.sub}>CHAT OPENS ONCE A BID IS PLACED</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.onSurface} style={{ marginTop: spacing["3xl"] }} />
      ) : (
        <FlatList
          data={convos}
          keyExtractor={(c) => `${c.job_id}-${c.contractor_id}`}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              testID={`convo-${item.job_id}-${item.contractor_id}`}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceSecondary }]}
              onPress={() =>
                router.push(`/chat/${item.job_id}?contractorId=${item.contractor_id}&name=${encodeURIComponent(item.counterpart_name)}&jobTitle=${encodeURIComponent(item.job_title)}`)
              }
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(item.counterpart_name || "?").slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>{item.counterpart_name || "USER"}</Text>
                <Text style={styles.job} numberOfLines={1}>RE: {item.job_title}</Text>
                <Text style={styles.last} numberOfLines={1}>{item.last_message || "Say hello 👋"}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.onSurface} />
            </Pressable>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={40} color={colors.info} />
              <Text style={styles.emptyText}>NO CONVERSATIONS YET</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: BORDER, borderBottomColor: colors.brand },
  title: { fontFamily: fonts.displayBold, fontSize: type["2xl"], color: colors.brand, letterSpacing: 1 },
  sub: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurfaceInverse, marginTop: 2 },
  list: { padding: spacing.lg, paddingBottom: 120 },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.md, backgroundColor: colors.surface },
  avatar: { width: 44, height: 44, borderWidth: BORDER, borderColor: colors.border, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: fonts.displayBold, fontSize: type.base, color: colors.onSurface },
  name: { fontFamily: fonts.displayBold, fontSize: type.base, color: colors.onSurface },
  job: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info },
  last: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, marginTop: 2 },
  empty: { alignItems: "center", marginTop: spacing["3xl"], gap: spacing.md },
  emptyText: { fontFamily: fonts.mono, fontSize: type.base, color: colors.info },
});

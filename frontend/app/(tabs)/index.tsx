import React, { useState, useCallback } from "react";
import { View, Text, FlatList, StyleSheet, RefreshControl, Pressable, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { ChipRow } from "@/src/components/ChipRow";
import { JobCard, Job } from "@/src/components/JobCard";
import { api } from "@/src/api";
import { useAuth } from "@/src/context/AuthContext";
import { COUNTIES, CATEGORIES } from "@/src/constants";

const EMPTY_IMG =
  "https://images.pexels.com/photos/5484718/pexels-photo-5484718.jpeg?auto=compress&cs=tinysrgb&w=800";

export default function Feed() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const [county, setCounty] = useState("All");
  const [category, setCategory] = useState("All");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (county !== "All") params.append("county", county);
      if (category !== "All") params.append("category", category);
      params.append("status", "open");
      const data = await api.get<Job[]>(`/jobs?${params.toString()}`);
      setJobs(data);
    } catch {
      setJobs([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [county, category]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.brand}>I KNOW A GUY</Text>
            <Text style={styles.sub}>OPEN JOBS · ARKANSAS</Text>
          </View>
          <View style={styles.feeBadge}>
            <Text style={styles.feeText}>10% FEE</Text>
          </View>
        </View>
        <ChipRow options={["All", ...CATEGORIES]} value={category} onChange={setCategory} testIDPrefix="cat-filter" />
        <ChipRow options={["All", ...COUNTIES]} value={county} onChange={setCounty} testIDPrefix="county-filter" />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.onSurface} style={{ marginTop: spacing["3xl"] }} />
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(j) => j.job_id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.onSurface} />}
          renderItem={({ item }) => (
            <JobCard job={item} onPress={() => router.push(`/job/${item.job_id}`)} />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Image source={{ uri: EMPTY_IMG }} style={styles.emptyImg} contentFit="cover" />
              <Text style={styles.emptyText}>NO JOBS IN THIS SECTOR</Text>
              <Text style={styles.emptySub}>ADJUST FILTERS OR CHECK BACK SOON</Text>
            </View>
          }
        />
      )}

      {user?.role === "client" && (
        <Pressable
          testID="post-job-fab"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push("/job/new");
          }}
          style={[styles.fab, { bottom: spacing.lg }]}
        >
          <Ionicons name="add" size={26} color={colors.onSurface} />
          <Text style={styles.fabText}>POST JOB</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingBottom: spacing.sm, borderBottomWidth: BORDER, borderBottomColor: colors.brand },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  brand: { fontFamily: fonts.displayBold, fontSize: type["2xl"], color: colors.brand, letterSpacing: 1 },
  sub: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurfaceInverse, marginTop: 2 },
  feeBadge: { borderWidth: BORDER, borderColor: colors.brand, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  feeText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.brand },
  list: { padding: spacing.lg, paddingBottom: 120 },
  empty: { alignItems: "center", marginTop: spacing["2xl"], gap: spacing.md, paddingHorizontal: spacing.lg },
  emptyImg: { width: "100%", height: 200, borderWidth: BORDER, borderColor: colors.border },
  emptyText: { fontFamily: fonts.displayBold, fontSize: type.xl, color: colors.onSurface },
  emptySub: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info },
  fab: {
    position: "absolute",
    right: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.brand,
    borderWidth: BORDER,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  fabText: { fontFamily: fonts.mono, fontSize: type.base, letterSpacing: 1, color: colors.onSurface },
});

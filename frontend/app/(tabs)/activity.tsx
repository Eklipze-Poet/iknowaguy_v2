import React, { useState, useCallback } from "react";
import { View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { JobCard, Job } from "@/src/components/JobCard";
import { BidRow } from "@/src/components/BidRow";
import { api } from "@/src/api";
import { useAuth } from "@/src/context/AuthContext";

type BidWithJob = {
  bid_id: string;
  amount: number;
  status: string;
  message?: string;
  created_at: string;
  job: Job | null;
};

export default function Activity() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const isClient = user?.role === "client";

  const [jobs, setJobs] = useState<Job[]>([]);
  const [bids, setBids] = useState<BidWithJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      if (isClient) setJobs(await api.get<Job[]>("/my/jobs"));
      else setBids(await api.get<BidWithJob[]>("/my/bids"));
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isClient]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Text style={styles.title}>{isClient ? "MY JOBS" : "MY BIDS"}</Text>
        <Text style={styles.sub}>{isClient ? "JOBS YOU POSTED" : "WORK YOU BID ON"}</Text>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.onSurface} style={{ marginTop: spacing["3xl"] }} />
      ) : isClient ? (
        <FlatList
          data={jobs}
          keyExtractor={(j) => j.job_id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          renderItem={({ item }) => <JobCard job={item} onPress={() => router.push(`/job/${item.job_id}`)} />}
          ListEmptyComponent={<Empty text="YOU HAVEN'T POSTED ANY JOBS YET" />}
        />
      ) : (
        <FlatList
          data={bids}
          keyExtractor={(b) => b.bid_id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          renderItem={({ item }) =>
            item.job ? (
              <BidRow
                jobTitle={item.job.title}
                jobStatus={item.job.status}
                amount={item.amount}
                bidStatus={item.status}
                onPress={() => router.push(`/job/${item.job!.job_id}`)}
              />
            ) : null
          }
          ListEmptyComponent={<Empty text="YOU HAVEN'T PLACED ANY BIDS YET" />}
        />
      )}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: BORDER, borderBottomColor: colors.brand },
  title: { fontFamily: fonts.displayBold, fontSize: type["2xl"], color: colors.brand, letterSpacing: 1 },
  sub: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurfaceInverse, marginTop: 2 },
  list: { padding: spacing.lg, paddingBottom: 120 },
  empty: { alignItems: "center", marginTop: spacing["3xl"], paddingHorizontal: spacing.lg },
  emptyText: { fontFamily: fonts.mono, fontSize: type.base, color: colors.info, textAlign: "center", letterSpacing: 0.5 },
});

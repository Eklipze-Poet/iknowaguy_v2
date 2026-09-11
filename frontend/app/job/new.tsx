import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { Field } from "@/src/components/Field";
import { BrutalButton } from "@/src/components/BrutalButton";
import { useToast } from "@/src/components/Toast";
import { api } from "@/src/api";
import { COUNTIES, CATEGORIES, BID_WINDOW_OPTIONS } from "@/src/constants";

export default function NewJob() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Home");
  const [county, setCounty] = useState(COUNTIES[0]);
  const [budget, setBudget] = useState("");
  const [location, setLocation] = useState("");
  const [bidDays, setBidDays] = useState(7);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!title.trim() || !description.trim() || !budget) {
      return toast.show("Fill in title, details and budget", "error");
    }
    const b = parseFloat(budget);
    if (!b || b <= 0) return toast.show("Enter a valid budget", "error");
    setBusy(true);
    try {
      const job = await api.post<{ job_id: string }>("/jobs", {
        title: title.trim(),
        description: description.trim(),
        category,
        county,
        budget: b,
        location: location.trim(),
        bid_days: bidDays,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.show("Job posted!", "success");
      router.replace(`/job/${job.job_id}`);
    } catch (e: any) {
      toast.show(e.message || "Failed to post job", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="new-job-back" onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="close" size={26} color={colors.onSurfaceInverse} />
        </Pressable>
        <Text style={styles.headerTitle}>NEW WORK ORDER</Text>
        <View style={{ width: 26 }} />
      </View>

      <KeyboardAwareScrollView contentContainerStyle={styles.body} bottomOffset={20} keyboardShouldPersistTaps="handled">
        <Field label="TITLE" testID="job-title-input" value={title} onChangeText={setTitle} placeholder="Fix leaking roof" />
        <Field
          label="DETAILS"
          testID="job-description-input"
          value={description}
          onChangeText={setDescription}
          placeholder="Describe the work needed..."
          multiline
          style={{ height: 100, textAlignVertical: "top" }}
        />

        <Text style={styles.label}>CATEGORY</Text>
        <View style={styles.tagWrap}>
          {CATEGORIES.map((c) => (
            <Pressable key={c} testID={`job-cat-${c}`} onPress={() => { Haptics.selectionAsync(); setCategory(c); }} style={[styles.tag, category === c && styles.tagActive]}>
              <Ionicons name={c === "Auto" ? "car-sport" : "home"} size={15} color={category === c ? colors.onSurfaceInverse : colors.onSurface} />
              <Text style={[styles.tagText, category === c && styles.tagTextActive]}>{c.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>COUNTY</Text>
        <View style={styles.tagWrap}>
          {COUNTIES.map((c) => (
            <Pressable key={c} testID={`job-county-${c}`} onPress={() => { Haptics.selectionAsync(); setCounty(c); }} style={[styles.tag, county === c && styles.tagActive]}>
              <Text style={[styles.tagText, county === c && styles.tagTextActive]}>{c.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ height: spacing.lg }} />
        <Field label="BUDGET ($)" testID="job-budget-input" value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="500.00" />
        <Field label="LOCATION (OPTIONAL)" testID="job-location-input" value={location} onChangeText={setLocation} placeholder="Hot Springs, AR" />

        <Text style={styles.label}>BIDDING WINDOW · YOU DECIDE HOW LONG</Text>
        <View style={styles.tagWrap}>
          {BID_WINDOW_OPTIONS.map((o) => (
            <Pressable key={o.days} testID={`bid-window-${o.days}`} onPress={() => { Haptics.selectionAsync(); setBidDays(o.days); }} style={[styles.tag, bidDays === o.days && styles.tagActive]}>
              <Text style={[styles.tagText, bidDays === o.days && styles.tagTextActive]}>{o.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.hint}>Contractors can bid until this window closes.</Text>

        <View style={styles.feeNote}>
          <Ionicons name="cash-outline" size={16} color={colors.onSurface} />
          <Text style={styles.feeNoteText}>I Know A Guy adds a 10% service fee at checkout after you accept a bid.</Text>
        </View>

        <BrutalButton title="POST JOB" onPress={submit} loading={busy} testID="submit-job-button" style={{ marginTop: spacing.lg }} />
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontFamily: fonts.mono, fontSize: type.lg, color: colors.brand, letterSpacing: 1 },
  body: { padding: spacing.lg, paddingBottom: spacing["3xl"] },
  label: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.info, marginBottom: spacing.sm },
  tagWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  tag: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: BORDER, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.surface },
  tagActive: { backgroundColor: colors.surfaceInverse },
  tagText: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.onSurface },
  tagTextActive: { color: colors.onSurfaceInverse },
  hint: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info, marginBottom: spacing.md },
  feeNote: { flexDirection: "row", gap: spacing.sm, borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, backgroundColor: colors.brandTertiary, marginTop: spacing.sm },
  feeNoteText: { flex: 1, fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, lineHeight: 18 },
});

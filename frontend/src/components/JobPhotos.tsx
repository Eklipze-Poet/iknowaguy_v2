import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Linking } from "react-native";
import { Image } from "expo-image";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { fileUrl, getToken, uploadJobPhoto } from "@/src/api";
import { useToast } from "@/src/components/Toast";

type Photo = { path: string; uploaded_at: string };

export function JobPhotos({
  jobId,
  before,
  after,
  canUpload,
  onChange,
}: {
  jobId: string;
  before: Photo[];
  after: Photo[];
  canUpload: boolean;
  onChange: (job: any) => void;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [uploading, setUploading] = useState<"before" | "after" | null>(null);
  const toast = useToast();

  useEffect(() => {
    getToken().then(setToken);
  }, []);

  const ensurePermission = useCallback(
    async (source: "camera" | "library"): Promise<boolean> => {
      const get =
        source === "camera"
          ? ImagePicker.getCameraPermissionsAsync
          : ImagePicker.getMediaLibraryPermissionsAsync;
      const req =
        source === "camera"
          ? ImagePicker.requestCameraPermissionsAsync
          : ImagePicker.requestMediaLibraryPermissionsAsync;
      let perm = await get();
      if (perm.granted) return true;
      if (perm.canAskAgain) perm = await req();
      if (perm.granted) return true;
      toast.show(
        source === "camera" ? "Camera access is off — open Settings" : "Photo access is off — open Settings",
        "error"
      );
      Linking.openSettings();
      return false;
    },
    [toast]
  );

  const pick = useCallback(
    async (phase: "before" | "after", source: "camera" | "library") => {
      const ok = await ensurePermission(source);
      if (!ok) return;
      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      setUploading(phase);
      try {
        const updated = await uploadJobPhoto(jobId, phase, {
          uri: asset.uri,
          name: asset.fileName || undefined,
          mimeType: asset.mimeType || undefined,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        toast.show(`${phase === "before" ? "Before" : "After"} photo added`, "success");
        onChange(updated);
      } catch (e: any) {
        toast.show(e.message || "Upload failed", "error");
      } finally {
        setUploading(null);
      }
    },
    [ensurePermission, jobId, onChange, toast]
  );

  const renderPhase = (phase: "before" | "after", photos: Photo[]) => (
    <View style={styles.phaseBlock}>
      <View style={styles.phaseHeader}>
        <Text style={styles.phaseTitle}>{phase.toUpperCase()}</Text>
        {uploading === phase && <ActivityIndicator size="small" color={colors.onSurface} />}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
        {photos.map((p) => (
          <Image
            key={p.path}
            testID={`photo-${phase}-${p.path}`}
            source={{ uri: fileUrl(p.path, token) }}
            style={styles.photo}
            contentFit="cover"
          />
        ))}
        {canUpload && (
          <>
            <Pressable
              testID={`add-${phase}-camera`}
              onPress={() => pick(phase, "camera")}
              style={styles.addBox}
              disabled={uploading !== null}
            >
              <Ionicons name="camera" size={22} color={colors.onSurface} />
              <Text style={styles.addText}>CAMERA</Text>
            </Pressable>
            <Pressable
              testID={`add-${phase}-gallery`}
              onPress={() => pick(phase, "library")}
              style={styles.addBox}
              disabled={uploading !== null}
            >
              <Ionicons name="images" size={22} color={colors.onSurface} />
              <Text style={styles.addText}>GALLERY</Text>
            </Pressable>
          </>
        )}
        {!canUpload && photos.length === 0 && (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>NO {phase.toUpperCase()} PHOTOS</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );

  return (
    <View>
      <Text style={styles.sectionLabel}>BEFORE / AFTER PHOTOS</Text>
      {canUpload && <Text style={styles.hint}>Document the work you did on this job.</Text>}
      {renderPhase("before", before)}
      {renderPhase("after", after)}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.info, marginTop: spacing.lg, marginBottom: spacing.xs },
  hint: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info, marginBottom: spacing.sm },
  phaseBlock: { marginBottom: spacing.md },
  phaseHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm },
  phaseTitle: { fontFamily: fonts.displayBold, fontSize: type.lg, color: colors.onSurface, letterSpacing: 1 },
  photoRow: { gap: spacing.sm, paddingRight: spacing.lg },
  photo: { width: 120, height: 120, borderWidth: BORDER, borderColor: colors.border },
  addBox: {
    width: 90,
    height: 120,
    borderWidth: BORDER,
    borderColor: colors.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: colors.surfaceSecondary,
  },
  addText: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1, color: colors.onSurface },
  emptyBox: { width: 200, height: 120, borderWidth: BORDER, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceSecondary },
  emptyText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info },
});

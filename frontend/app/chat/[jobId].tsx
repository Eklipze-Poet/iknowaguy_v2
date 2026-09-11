import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, Text, StyleSheet, FlatList, TextInput, Pressable } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from "@react-native-vector-icons/ionicons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { api } from "@/src/api";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";

type Message = {
  message_id: string;
  sender_id: string;
  text: string;
  created_at: string;
};

export default function Chat() {
  const { jobId, contractorId, name, jobTitle } = useLocalSearchParams<{
    jobId: string;
    contractorId: string;
    name?: string;
    jobTitle?: string;
  }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const listRef = useRef<FlatList>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.get<Message[]>(`/jobs/${jobId}/messages?contractor_id=${contractorId}`);
      setMessages(data);
    } catch (e: any) {
      /* silent on poll */
    }
  }, [jobId, contractorId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setSending(true);
    setText("");
    try {
      const msg = await api.post<Message>(`/jobs/${jobId}/messages`, { contractor_id: contractorId, text: t });
      setMessages((prev) => [...prev, msg]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (e: any) {
      toast.show(e.message || "Failed to send", "error");
      setText(t);
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="chat-back" onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={colors.onSurfaceInverse} />
        </Pressable>
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <Text style={styles.headerName} numberOfLines={1}>{name || "CHAT"}</Text>
          <Text style={styles.headerJob} numberOfLines={1}>RE: {jobTitle || "JOB"}</Text>
        </View>
        <Pressable testID="chat-open-job" onPress={() => router.push(`/job/${jobId}`)} hitSlop={12}>
          <Ionicons name="briefcase" size={22} color={colors.brand} />
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior="translate-with-padding" keyboardVerticalOffset={0} style={{ flex: 1 }}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.message_id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.sender_id === user?.user_id;
            return (
              <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text style={[styles.bubbleText, mine && { color: colors.onSurface }]}>{item.text}</Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={<Text style={styles.empty}>NO MESSAGES YET — START THE CONVERSATION</Text>}
        />
        <View style={[styles.inputBar, { paddingBottom: insets.bottom || spacing.sm }]}>
          <TextInput
            testID="chat-input"
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="Type a message..."
            placeholderTextColor={colors.info}
            multiline
          />
          <Pressable testID="chat-send" onPress={send} disabled={sending} style={styles.sendBtn}>
            <Ionicons name="arrow-up" size={22} color={colors.onSurface} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, flexDirection: "row", alignItems: "center" },
  headerName: { fontFamily: fonts.displayBold, fontSize: type.lg, color: colors.brand },
  headerJob: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurfaceInverse },
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  bubbleRow: { flexDirection: "row" },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  bubble: { maxWidth: "78%", borderWidth: BORDER, borderColor: colors.border, padding: spacing.md },
  bubbleMine: { backgroundColor: colors.brand },
  bubbleTheirs: { backgroundColor: colors.surfaceSecondary },
  bubbleText: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface, lineHeight: 20 },
  empty: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info, textAlign: "center", marginTop: spacing["2xl"] },
  inputBar: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm, padding: spacing.md, borderTopWidth: BORDER, borderTopColor: colors.border, backgroundColor: colors.surface },
  input: { flex: 1, borderWidth: BORDER, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface, maxHeight: 120, minHeight: 44 },
  sendBtn: { width: 48, height: 48, borderWidth: BORDER, borderColor: colors.border, backgroundColor: colors.brand, alignItems: "center", justifyContent: "center" },
});

import React, { useState, useCallback, useRef, useMemo } from "react";
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import BottomSheet, { BottomSheetBackdrop } from "@gorhom/bottom-sheet";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { colors, fonts, spacing, type, BORDER } from "@/src/theme";
import { BrutalButton } from "@/src/components/BrutalButton";
import { Field } from "@/src/components/Field";
import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import { api } from "@/src/api";
import { Job } from "@/src/components/JobCard";
import { JobPhotos } from "@/src/components/JobPhotos";
import { Stars } from "@/src/components/Stars";
import { STATUS_LABEL, dollars, timeLeft } from "@/src/constants";

type Bid = {
  bid_id: string;
  contractor_id: string;
  contractor_name: string;
  contractor_rating: number;
  contractor_rating_count: number;
  contractor_jobs_done: number;
  amount: number;
  message: string;
  eta_days?: number;
  status: string;
  created_at: string;
};

type Review = {
  review_id: string;
  rater_id: string;
  rater_name: string;
  stars: number;
  comment: string;
  created_at: string;
};

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();

  const [job, setJob] = useState<Job | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [myReview, setMyReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [eta, setEta] = useState("");

  const [reviewStars, setReviewStars] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const sheetRef = useRef<BottomSheet>(null);
  const reviewSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ["70%"], []);

  const isOwner = user?.user_id === job?.client_id;
  const isContractor = user?.role === "contractor";
  const myBid = bids.find((b) => b.contractor_id === user?.user_id);

  const load = useCallback(async () => {
    try {
      const [j, b, r] = await Promise.all([
        api.get<Job>(`/jobs/${id}`),
        api.get<Bid[]>(`/jobs/${id}/bids`),
        api.get<{ reviews: Review[]; my_review: Review | null }>(`/jobs/${id}/reviews`),
      ]);
      setJob(j);
      setBids(b);
      setReviews(r.reviews);
      setMyReview(r.my_review);
    } catch (e: any) {
      toast.show(e.message || "Failed to load job", "error");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const submitBid = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return toast.show("Enter a valid bid amount", "error");
    setBusy(true);
    try {
      await api.post(`/jobs/${id}/bids`, {
        amount: amt,
        message: message.trim(),
        eta_days: eta ? parseInt(eta) : null,
      });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      sheetRef.current?.close();
      setAmount(""); setMessage(""); setEta("");
      toast.show("Bid placed!", "success");
      load();
    } catch (e: any) {
      toast.show(e.message || "Failed to place bid", "error");
    } finally {
      setBusy(false);
    }
  };

  const acceptBid = async (bidId: string) => {
    setBusy(true);
    try {
      await api.post(`/bids/${bidId}/accept`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.show("Bid accepted — proceed to payment", "success");
      load();
    } catch (e: any) {
      toast.show(e.message || "Failed to accept", "error");
    } finally {
      setBusy(false);
    }
  };

  const completeJob = async () => {
    setBusy(true);
    try {
      await api.post(`/jobs/${id}/complete`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.show("Job marked complete — leave a rating!", "success");
      load();
    } catch (e: any) {
      toast.show(e.message || "Cannot complete yet", "error");
    } finally {
      setBusy(false);
    }
  };

  const submitReview = async () => {
    setBusy(true);
    try {
      await api.post(`/jobs/${id}/review`, { stars: reviewStars, comment: reviewComment.trim() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      reviewSheetRef.current?.close();
      setReviewComment("");
      toast.show("Thanks for your rating!", "success");
      load();
    } catch (e: any) {
      toast.show(e.message || "Failed to submit rating", "error");
    } finally {
      setBusy(false);
    }
  };

  const openChat = (contractorId: string, counterpartName: string) => {
    router.push(
      `/chat/${id}?contractorId=${contractorId}&name=${encodeURIComponent(counterpartName)}&jobTitle=${encodeURIComponent(job?.title || "")}`
    );
  };

  if (loading || !job) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator color={colors.onSurface} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable testID="job-back-button" onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="arrow-back" size={24} color={colors.onSurfaceInverse} />
        </Pressable>
        <Text style={styles.headerTitle}>WORK ORDER</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.statusTag}>
          <Text style={styles.statusText}>{STATUS_LABEL[job.status] ?? job.status.toUpperCase()}</Text>
        </View>
        <Text style={styles.title}>{job.title}</Text>

        <View style={styles.orderBox}>
          <Row label="CATEGORY:" value={job.category.toUpperCase()} />
          <Row label="COUNTY:" value={job.county.toUpperCase()} />
          {!!job.location && <Row label="LOCATION:" value={job.location.toUpperCase()} />}
          <Row label="BUDGET:" value={dollars(job.budget)} />
          {job.status === "open" && !!job.bid_close_at && (
            <Row label="BIDS CLOSE:" value={timeLeft(job.bid_close_at)} />
          )}
          <Row label="POSTED BY:" value={(job.client_name || "CLIENT").toUpperCase()} />
        </View>

        <Text style={styles.sectionLabel}>DETAILS</Text>
        <Text style={styles.desc}>{job.description}</Text>

        <View style={styles.divider} />
        <Text style={styles.sectionLabel}>BIDS ({bids.length})</Text>

        {bids.length === 0 && <Text style={styles.noBids}>NO BIDS YET</Text>}
        {bids.map((bid) => (
          <View key={bid.bid_id} style={styles.bidRow} testID={`bid-${bid.bid_id}`}>
            <View style={styles.bidTop}>
              <Text style={styles.bidName}>{bid.contractor_name.toUpperCase()}</Text>
              <Text style={styles.bidAmount}>{dollars(bid.amount)}</Text>
            </View>
            <View style={styles.bidRating}>
              <Stars value={bid.contractor_rating} size={13} />
              <Text style={styles.bidMetaText}>
                {bid.contractor_rating_count > 0 ? `${bid.contractor_rating} (${bid.contractor_rating_count})` : "NEW"}
                {bid.contractor_jobs_done ? ` · ${bid.contractor_jobs_done} JOBS` : ""}
              </Text>
            </View>
            {!!bid.message && <Text style={styles.bidMsg}>{bid.message}</Text>}
            <View style={styles.bidMeta}>
              {bid.eta_days != null && <Text style={styles.bidMetaText}>ETA: {bid.eta_days}D</Text>}
              <View style={[styles.bidStatus, bid.status === "accepted" && { backgroundColor: colors.success }]}>
                <Text style={styles.bidStatusText}>{bid.status.toUpperCase()}</Text>
              </View>
            </View>
            {isOwner && (
              <View style={styles.bidActions}>
                <BrutalButton
                  title="CHAT"
                  variant="outline"
                  small
                  icon={<Ionicons name="chatbubble-ellipses" size={15} color={colors.onSurface} />}
                  onPress={() => openChat(bid.contractor_id, bid.contractor_name)}
                  testID={`chat-bid-${bid.bid_id}`}
                  style={{ flex: 1 }}
                />
                {job.status === "open" && (
                  <BrutalButton
                    title="ACCEPT"
                    small
                    onPress={() => acceptBid(bid.bid_id)}
                    loading={busy}
                    testID={`accept-bid-${bid.bid_id}`}
                    style={{ flex: 1 }}
                  />
                )}
              </View>
            )}
          </View>
        ))}

        {job.contractor_id && (
          <>
            <View style={styles.divider} />
            <JobPhotos
              jobId={job.job_id}
              before={job.before_photos || []}
              after={job.after_photos || []}
              canUpload={user?.user_id === job.contractor_id}
              onChange={(updated) => setJob(updated)}
            />
          </>
        )}

        {(job.status === "completed" || job.status === "paid") && (
          <>
            <View style={styles.divider} />
            <Text style={styles.sectionLabel}>RATINGS ({reviews.length})</Text>
            {reviews.length === 0 && <Text style={styles.noBids}>NO RATINGS YET</Text>}
            {reviews.map((r) => (
              <View key={r.review_id} style={styles.reviewRow} testID={`review-${r.review_id}`}>
                <View style={styles.reviewTop}>
                  <Text style={styles.reviewName}>{r.rater_name.toUpperCase()}</Text>
                  <Stars value={r.stars} size={14} />
                </View>
                {!!r.comment && <Text style={styles.reviewComment}>{r.comment}</Text>}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* Sticky action bar */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        {isContractor && job.status === "open" && job.bids_open !== false && !myBid && (
          <BrutalButton title="PLACE A BID" onPress={() => sheetRef.current?.expand()} testID="open-bid-sheet-button" />
        )}
        {isContractor && job.status === "open" && job.bids_open === false && !myBid && (
          <View style={[styles.myBidInfo, { backgroundColor: colors.error }]}>
            <Text style={[styles.myBidText, { color: colors.onError }]}>BIDDING WINDOW CLOSED</Text>
          </View>
        )}
        {isContractor && myBid && (
          <View style={styles.footerStack}>
            <View style={styles.myBidInfo}>
              <Text style={styles.myBidText}>YOUR BID: {dollars(myBid.amount)} · {myBid.status.toUpperCase()}</Text>
            </View>
            <BrutalButton
              title="CHAT WITH CLIENT"
              variant="dark"
              icon={<Ionicons name="chatbubble-ellipses" size={16} color={colors.onSurfaceInverse} />}
              onPress={() => openChat(user!.user_id, job.client_name || "Client")}
              testID="contractor-chat-button"
            />
            {(job.status === "completed" || job.status === "paid") && !myReview && (
              <BrutalButton title="RATE THE CLIENT" onPress={() => reviewSheetRef.current?.expand()} testID="rate-button" />
            )}
            {(job.status === "completed" || job.status === "paid") && myReview && (
              <View style={[styles.myBidInfo, { backgroundColor: colors.brandTertiary }]}>
                <Text style={styles.myBidText}>YOU RATED THIS JOB · THANKS</Text>
              </View>
            )}
          </View>
        )}
        {isOwner && job.status === "assigned" && (job.after_photos?.length ? (
          <BrutalButton title="CONFIRM JOB COMPLETE" onPress={completeJob} loading={busy} testID="confirm-complete-button" />
        ) : (
          <View style={styles.myBidInfo}>
            <Text style={styles.myBidText}>IN PROGRESS · WAITING FOR THE AFTER PHOTO</Text>
          </View>
        ))}
        {isOwner && job.status === "completed" && (
          <View style={styles.footerStack}>
            <BrutalButton
              title={`PAY 10% FEE · ${dollars((job.accepted_amount || 0) * 0.1)}`}
              onPress={() => router.push(`/checkout/${job.job_id}`)}
              testID="go-checkout-button"
            />
            {!myReview && (
              <BrutalButton title="RATE THE CONTRACTOR" variant="dark" onPress={() => reviewSheetRef.current?.expand()} testID="rate-button" />
            )}
          </View>
        )}
        {isOwner && job.status === "paid" && (
          <View style={styles.footerStack}>
            <View style={[styles.myBidInfo, { backgroundColor: colors.success }]}>
              <Text style={styles.myBidText}>COMPLETE · 10% FEE PAID</Text>
            </View>
            {!myReview && (
              <BrutalButton title="RATE THE CONTRACTOR" onPress={() => reviewSheetRef.current?.expand()} testID="rate-button" />
            )}
          </View>
        )}
        {isOwner && job.status === "open" && (
          <View style={styles.myBidInfo}>
            <Text style={styles.myBidText}>WAITING FOR BIDS · {bids.length} SO FAR</Text>
          </View>
        )}
      </View>

      <BottomSheet
        ref={sheetRef}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose
        backdropComponent={(props) => (
          <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
        )}
        handleStyle={styles.sheetHandle}
        backgroundStyle={styles.sheetBg}
      >
        <KeyboardAwareScrollView contentContainerStyle={styles.sheetContent} bottomOffset={20}>
          <Text style={styles.sheetTitle}>PLACE YOUR BID</Text>
          <Text style={styles.sheetSub}>CLIENT BUDGET: {dollars(job.budget)}</Text>
          <Field label="YOUR BID ($)" testID="bid-amount-input" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
          <Field label="ETA (DAYS)" testID="bid-eta-input" value={eta} onChangeText={setEta} keyboardType="number-pad" placeholder="3" />
          <Field label="MESSAGE" testID="bid-message-input" value={message} onChangeText={setMessage} placeholder="Why choose you?" multiline style={{ height: 90, textAlignVertical: "top" }} />
          <BrutalButton title="SUBMIT BID" onPress={submitBid} loading={busy} testID="submit-bid-button" />
        </KeyboardAwareScrollView>
      </BottomSheet>

      <BottomSheet
        ref={reviewSheetRef}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose
        backdropComponent={(props) => (
          <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
        )}
        handleStyle={styles.sheetHandle}
        backgroundStyle={styles.sheetBg}
      >
        <KeyboardAwareScrollView contentContainerStyle={styles.sheetContent} bottomOffset={20}>
          <Text style={styles.sheetTitle}>LEAVE A RATING</Text>
          <Text style={styles.sheetSub}>HOW DID IT GO?</Text>
          <View style={{ alignItems: "center", marginVertical: spacing.lg }}>
            <Stars value={reviewStars} size={40} onChange={setReviewStars} testID="review-stars" />
          </View>
          <Field
            label="COMMENT (OPTIONAL)"
            testID="review-comment-input"
            value={reviewComment}
            onChangeText={setReviewComment}
            placeholder="Share your experience..."
            multiline
            style={{ height: 90, textAlignVertical: "top" }}
          />
          <BrutalButton title="SUBMIT RATING" onPress={submitReview} loading={busy} testID="submit-review-button" />
        </KeyboardAwareScrollView>
      </BottomSheet>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.orderRow}>
      <Text style={styles.orderLabel}>{label}</Text>
      <Text style={styles.orderValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  header: { backgroundColor: colors.surfaceInverse, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontFamily: fonts.mono, fontSize: type.lg, color: colors.brand, letterSpacing: 2 },
  body: { padding: spacing.lg, paddingBottom: spacing["3xl"] },
  statusTag: { alignSelf: "flex-start", backgroundColor: colors.brand, borderWidth: BORDER, borderColor: colors.border, paddingHorizontal: spacing.sm, paddingVertical: 3, marginBottom: spacing.sm },
  statusText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface },
  title: { fontFamily: fonts.displayBold, fontSize: type["3xl"], color: colors.onSurface, marginBottom: spacing.lg, lineHeight: 34 },
  orderBox: { borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, gap: spacing.sm, backgroundColor: colors.surfaceSecondary },
  orderRow: { flexDirection: "row", justifyContent: "space-between" },
  orderLabel: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info },
  orderValue: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface },
  sectionLabel: { fontFamily: fonts.mono, fontSize: type.sm, letterSpacing: 1, color: colors.info, marginTop: spacing.lg, marginBottom: spacing.sm },
  desc: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface, lineHeight: 20 },
  divider: { height: BORDER, backgroundColor: colors.border, marginTop: spacing.lg },
  noBids: { fontFamily: fonts.mono, fontSize: type.base, color: colors.info },
  bidRow: { borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.md, gap: spacing.xs },
  bidTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  bidName: { fontFamily: fonts.displayBold, fontSize: type.lg, color: colors.onSurface },
  bidAmount: { fontFamily: fonts.mono, fontSize: type.lg, color: colors.onSurface },
  bidMsg: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, lineHeight: 18 },
  bidMeta: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: 2 },
  bidMetaText: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info },
  bidRating: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  bidActions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  reviewRow: { borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, marginBottom: spacing.md, gap: spacing.xs },
  reviewTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  reviewName: { fontFamily: fonts.displayBold, fontSize: type.base, color: colors.onSurface },
  reviewComment: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.onSurface, lineHeight: 18 },
  footerStack: { gap: spacing.sm },
  bidStatus: { borderWidth: BORDER, borderColor: colors.border, paddingHorizontal: spacing.sm, paddingVertical: 2, backgroundColor: colors.brandTertiary },
  bidStatusText: { fontFamily: fonts.mono, fontSize: 10, color: colors.onSurface },
  footer: { padding: spacing.lg, borderTopWidth: BORDER, borderTopColor: colors.border, backgroundColor: colors.surface },
  myBidInfo: { borderWidth: BORDER, borderColor: colors.border, padding: spacing.md, backgroundColor: colors.brandTertiary, alignItems: "center" },
  myBidText: { fontFamily: fonts.mono, fontSize: type.base, color: colors.onSurface, letterSpacing: 0.5 },
  sheetHandle: { backgroundColor: colors.surfaceInverse },
  sheetBg: { backgroundColor: colors.surface, borderRadius: 0, borderWidth: BORDER, borderColor: colors.border },
  sheetContent: { padding: spacing.lg, paddingBottom: spacing["3xl"] },
  sheetTitle: { fontFamily: fonts.displayBold, fontSize: type["2xl"], color: colors.onSurface },
  sheetSub: { fontFamily: fonts.mono, fontSize: type.sm, color: colors.info, marginBottom: spacing.lg, marginTop: 2 },
});

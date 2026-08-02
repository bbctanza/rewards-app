import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Dimensions,
    PanResponder,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const SCREEN_WIDTH = Dimensions.get("window").width;
const SWIPE_THRESHOLD = 120;

export default function ApprovalQueue() {
  const colors = useTheme();

  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [note, setNote] = useState("");

  const pan = useRef(new Animated.ValueXY()).current;

  const fetchPendingSubmissions = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("proof_submissions")
        .select(
          `
          id,
          proof_text,
          proof_image_url,
          created_at,
          student:profiles!student_id(id, display_name),
          quest:quests!quest_id(id, title, points_reward)
        `,
        )
        .eq("status", "pending")
        .order("created_at", { ascending: true });

      if (!error && data) {
        setSubmissions(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPendingSubmissions();
  }, [fetchPendingSubmissions]);

  const currentSubmission = submissions[0];

  const handleApprove = useCallback(
    async (submissionId: string) => {
      try {
        setProcessing(true);
        const { error } = await supabase.rpc(
          "rpc_approve_submission" as any,
          {
            p_submission_id: submissionId,
            p_reviewer_note: note.trim() || undefined,
          } as any,
        );

        if (error) throw error;

        // Remove top card from deck
        setSubmissions((prev) =>
          prev.filter((item) => item.id !== submissionId),
        );
        setNote("");
      } catch (err: any) {
        Alert.alert("Approval failed", err.message ?? "Unknown error");
      } finally {
        setProcessing(false);
        pan.setValue({ x: 0, y: 0 });
      }
    },
    [note, pan],
  );

  const handleDeny = useCallback(
    async (submissionId: string) => {
      try {
        setProcessing(true);
        const { error } = await supabase.rpc(
          "rpc_deny_submission" as any,
          {
            p_submission_id: submissionId,
            p_reviewer_note: note.trim() || undefined,
          } as any,
        );

        if (error) throw error;

        // Remove top card from deck
        setSubmissions((prev) =>
          prev.filter((item) => item.id !== submissionId),
        );
        setNote("");
      } catch (err: any) {
        Alert.alert("Denial failed", err.message ?? "Unknown error");
      } finally {
        setProcessing(false);
        pan.setValue({ x: 0, y: 0 });
      }
    },
    [note, pan],
  );

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > SWIPE_THRESHOLD && currentSubmission) {
          // Swipe Right -> Approve
          Animated.spring(pan, {
            toValue: { x: SCREEN_WIDTH + 100, y: gesture.dy },
            useNativeDriver: false,
          }).start(() => handleApprove(currentSubmission.id));
        } else if (gesture.dx < -SWIPE_THRESHOLD && currentSubmission) {
          // Swipe Left -> Deny
          Animated.spring(pan, {
            toValue: { x: -SCREEN_WIDTH - 100, y: gesture.dy },
            useNativeDriver: false,
          }).start(() => handleDeny(currentSubmission.id));
        } else {
          // Reset Card
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            friction: 5,
            useNativeDriver: false,
          }).start();
        }
      },
    }),
  ).current;

  // Card Rotation during swipe
  const rotate = pan.x.interpolate({
    inputRange: [-SCREEN_WIDTH / 2, 0, SCREEN_WIDTH / 2],
    outputRange: ["-10deg", "0deg", "10deg"],
    extrapolate: "clamp",
  });

  const rotateAndTranslate = {
    transform: [{ rotate }, ...pan.getTranslateTransform()],
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={styles.headerContainer}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Approval Queue ✅
        </Text>
        <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
          Swipe Right to Approve • Swipe Left to Deny
        </Text>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color="#F59E0B" />
        </View>
      ) : submissions.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyCard}>
            <Ionicons name="checkmark-done-circle" size={56} color="#10B981" />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              All Caught Up! 🎉
            </Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              There are no pending proof submissions in the queue right now.
            </Text>

            <TouchableOpacity
              style={styles.refreshBtn}
              onPress={fetchPendingSubmissions}
            >
              <Ionicons name="refresh" size={18} color="#FFFFFF" />
              <Text style={styles.refreshBtnText}>Check Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.deckContainer}>
          {/* Main Swipe Card */}
          <Animated.View
            style={[
              styles.card,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
              rotateAndTranslate,
            ]}
            {...panResponder.panHandlers}
          >
            <View style={styles.cardHeader}>
              <View style={styles.studentBadge}>
                <Ionicons name="person" size={14} color="#818CF8" />
                <Text style={styles.studentBadgeText}>
                  {currentSubmission?.student?.display_name ?? "Member"}
                </Text>
              </View>

              <View style={styles.pointsBadge}>
                <Ionicons name="sparkles" size={14} color="#F59E0B" />
                <Text style={styles.pointsBadgeText}>
                  +{currentSubmission?.quest?.points_reward ?? 0} pts
                </Text>
              </View>
            </View>

            <Text style={[styles.questTitle, { color: colors.text }]}>
              {currentSubmission?.quest?.title}
            </Text>

            <Text style={[styles.proofLabel, { color: colors.textMuted }]}>
              Submitted Proof:
            </Text>
            <View
              style={[
                styles.proofBox,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.proofText, { color: colors.text }]}>
                "{currentSubmission?.proof_text || "No description provided."}"
              </Text>
            </View>

            <Text style={[styles.proofLabel, { color: colors.textMuted }]}>
              Reviewer Note (Optional):
            </Text>
            <TextInput
              style={[
                styles.noteInput,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              placeholder="Add optional note to student..."
              placeholderTextColor={colors.textMuted}
              value={note}
              onChangeText={setNote}
            />

            {/* Action Buttons */}
            <View style={styles.actionButtonsRow}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.denyBtn]}
                onPress={() => handleDeny(currentSubmission.id)}
                disabled={processing}
              >
                <Ionicons name="close" size={26} color="#EF4444" />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.approveBtn]}
                onPress={() => handleApprove(currentSubmission.id)}
                disabled={processing}
              >
                <Ionicons name="checkmark" size={26} color="#10B981" />
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "800",
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 4,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  emptyCard: {
    width: "100%",
    backgroundColor: "rgba(16, 185, 129, 0.08)",
    borderRadius: 28,
    padding: 36,
    alignItems: "center",
    borderWidth: 1.2,
    borderColor: "rgba(16, 185, 129, 0.25)",
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "800",
    marginTop: 14,
  },
  emptySub: {
    fontSize: 14,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 20,
  },
  refreshBtn: {
    flexDirection: "row",
    backgroundColor: "#10B981",
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 24,
    alignItems: "center",
    gap: 8,
  },
  refreshBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
  deckContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  card: {
    width: "100%",
    borderRadius: 28,
    padding: 24,
    borderWidth: 1.2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  studentBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(99, 102, 241, 0.15)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  studentBadgeText: {
    color: "#818CF8",
    fontSize: 13,
    fontWeight: "700",
  },
  pointsBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  pointsBadgeText: {
    color: "#F59E0B",
    fontSize: 13,
    fontWeight: "800",
  },
  questTitle: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 16,
  },
  proofLabel: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  proofBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  proofText: {
    fontSize: 15,
    fontStyle: "italic",
    lineHeight: 22,
  },
  noteInput: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    marginBottom: 24,
  },
  actionButtonsRow: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "center",
  },
  actionBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  denyBtn: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderWidth: 1.5,
    borderColor: "#EF4444",
  },
  approveBtn: {
    backgroundColor: "rgba(16, 185, 129, 0.15)",
    borderWidth: 1.5,
    borderColor: "#10B981",
  },
});

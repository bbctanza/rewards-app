import { SkeletonCard } from "@/components/ui/skeleton";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database";
import { Alert } from "@/utils/alert";
import { Ionicons } from "@expo/vector-icons";
import { QRScannerModal } from "@/components/ui/qr-scanner-modal";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

const PRESET_POINTS = [10, 25, 50, 100, 250];
const SCREEN_WIDTH = Dimensions.get("window").width;
const SWIPE_THRESHOLD = 120;
const STAFF_PRIMARY = "#3B82F6";

export default function SubmissionsScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();
  const params = useLocalSearchParams<{
    tab?: string;
    points?: string;
    reason?: string;
  }>();
  const [activeTab, setActiveTab] = useState<"approve" | "grant">(
    params.tab === "grant" ? "grant" : "approve",
  );

  // Give Points state
  const [grantSearchQuery, setGrantSearchQuery] = useState("");
  const [students, setStudents] = useState<ProfileRow[]>([]);
  const [grantSearching, setGrantSearching] = useState(false);
  const [selectedMember, setSelectedMember] = useState<ProfileRow | null>(null);
  const [points, setPoints] = useState(params.points ?? "50");
  const [reason, setReason] = useState(params.reason ?? "");
  const [grantSubmitting, setGrantSubmitting] = useState(false);

  // Approval state
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [appLoading, setAppLoading] = useState(true);
  const [appProcessing, setAppProcessing] = useState(false);
  const [appNote, setAppNote] = useState("");
  const [selectedImageModalUri, setSelectedImageModalUri] = useState<string | null>(null);

  // QR Scanner State
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scannedActive, setScannedActive] = useState(true);

  // Barcode / QR Scan Handler
  const processBarcodeScanned = useCallback(
    (scannedVal: string) => {
      if (!scannedActive) return;
      setScannedActive(false);
      const raw = scannedVal.trim();
      if (!raw) {
        setScannedActive(true);
        return;
      }
      // 1. Check if this is a Member Profile QR Code JSON
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.id && (parsed.type === "rewards_user_id" || parsed.role === "user")) {
          (async () => {
            try {
              const { data: memberProfile } = await (supabase
                .from("profiles")
                .select("*")
                .eq("id", parsed.id)
                .single() as any);

              if (memberProfile) {
                setSelectedMember(memberProfile);
                setActiveTab("grant");
                setScannerVisible(false);
                Alert.alert(
                  "Member Selected! ✨",
                  `Selected ${memberProfile.display_name} (${memberProfile.points_balance} pts). Enter points and reason below.`
                );
              }
            } finally {
              setScannedActive(true);
            }
          })();
          return;
        }
      } catch {
        // Not a JSON object, proceed to prefix checks
      }

      if (raw.toUpperCase().startsWith("QST-")) {
        const questIdPrefix = raw.toUpperCase().replace(/^QST-/, "");
        (async () => {
          try {
            const { data: questMatches } = await (supabase.from("quests") as any)
              .select("*")
              .eq("is_active", true);

            const matchedQuest = (questMatches || []).find((q: any) =>
              q.id.toUpperCase().startsWith(questIdPrefix)
            );

            if (!matchedQuest) {
              setScannerVisible(false);
              Alert.alert(
                "Quest Not Found ❌",
                `No active quest matching code "${raw}" was found.`,
                [{ text: "OK", onPress: () => setScannedActive(true) }]
              );
              return;
            }

            setScannerVisible(false);
            Alert.alert(
              "Quest Barcode Scanned! 🎯",
              `Quest: "${matchedQuest.title}"\nPoints: +${matchedQuest.points_reward} PTS\n\nConfigure grant amount in Give Points form?`,
              [
                { text: "Cancel", style: "cancel", onPress: () => setScannedActive(true) },
                {
                  text: "Fill Form ✨",
                  onPress: () => {
                    setActiveTab("grant");
                    setPoints(String(matchedQuest.points_reward));
                    setReason(`Completed quest: "${matchedQuest.title}" (Verification Barcode)`);
                    setScannedActive(true);
                  },
                },
              ]
            );
          } catch {
            setScannedActive(true);
          }
        })();
        return;
      }

      // Check for Prize Redemptions
      (async () => {
        try {
          let cleanScanned = raw;
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === "object" && parsed.id) cleanScanned = parsed.id;
          } catch {
            cleanScanned = raw.toUpperCase().replace(/^RWD-/, "");
          }

          const { data: redMatches } = await (supabase.from("redemptions") as any)
            .select("id, status, points_spent, student:profiles!student_id(display_name), prize:prizes!prize_id(title)")
            .limit(50);

          const match = (redMatches || []).find((r: any) => {
            const rawIdClean = r.id.replace(/-/g, "").slice(0, 6).toUpperCase();
            return cleanScanned === r.id || cleanScanned === rawIdClean || raw.toUpperCase() === rawIdClean;
          });

          if (match) {
            const studentObj = Array.isArray(match.student) ? match.student[0] : match.student;
            const prizeObj = Array.isArray(match.prize) ? match.prize[0] : match.prize;
            const studentName = studentObj?.display_name ?? "Member";
            const prizeTitle = prizeObj?.title ?? "Reward Voucher";

            setScannerVisible(false);
            if (match.status === "fulfilled") {
              Alert.alert("Already Fulfilled ⚠️", `Voucher for ${prizeTitle} was already fulfilled.`, [
                { text: "OK", onPress: () => setScannedActive(true) },
              ]);
            } else {
              Alert.alert(
                "Valid Reward Voucher! 🎉",
                `Member: ${studentName}\nReward: ${prizeTitle}\n\nFulfill this claim now?`,
                [
                  { text: "Cancel", style: "cancel", onPress: () => setScannedActive(true) },
                  {
                    text: "Mark Fulfilled ✅",
                    onPress: async () => {
                      const { error } = await (supabase.from("redemptions") as any)
                        .update({ status: "fulfilled" })
                        .eq("id", match.id);
                      if (!error) {
                        Alert.alert("Success ✨", `Claim for ${studentName} marked as fulfilled!`);
                      }
                      setScannedActive(true);
                    },
                  },
                ]
              );
            }
          } else {
            setScannerVisible(false);
            Alert.alert(
              "Code Not Found ❌",
              `No quest or reward voucher matching code "${raw}" was found.`,
              [{ text: "Try Again", onPress: () => setScannedActive(true) }]
            );
          }
        } catch {
          setScannedActive(true);
        }
      })();
    },
    [scannedActive]
  );

  // Animated card swipe setup using useMemo & ref-backed callbacks (React Compiler safe)
  const pan = useMemo(() => new Animated.ValueXY(), []);

  // Fetch pending submissions for approval
  const fetchPendingSubmissions = useCallback(async () => {
    try {
      setAppLoading(true);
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
      setAppLoading(false);
    }
  }, []);

  // Search members for grant points
  const searchMembers = useCallback(async (query: string) => {
    try {
      setGrantSearching(true);
      let builder = supabase.from("profiles").select("*").eq("role", "user");

      if (query.trim()) {
        builder = builder.ilike("display_name", `%${query.trim()}%`);
      }

      const { data, error } = await builder.limit(10);
      if (!error && data) {
        setStudents(data);
      }
    } finally {
      setGrantSearching(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "approve") {
      fetchPendingSubmissions();
    }
  }, [activeTab, fetchPendingSubmissions]);

  useEffect(() => {
    searchMembers(grantSearchQuery);
  }, [grantSearchQuery, searchMembers]);

  // Sync state from params without cascading renders
  const [prevParams, setPrevParams] = useState(params);
  if (
    params.tab !== prevParams.tab ||
    params.points !== prevParams.points ||
    params.reason !== prevParams.reason
  ) {
    setPrevParams(params);
    if (params.tab === "grant") {
      setActiveTab("grant");
      if (params.points) setPoints(params.points);
      if (params.reason) setReason(params.reason);
    } else if (params.tab === "approve") {
      setActiveTab("approve");
    }
  }

  const currentSubmission = submissions[0];

  // Approval handlers
  const handleApprove = useCallback(
    async (submissionId: string) => {
      try {
        setAppProcessing(true);
        const { error } = await supabase.rpc(
          "rpc_approve_submission" as any,
          {
            p_submission_id: submissionId,
            p_reviewer_note: appNote.trim() || undefined,
          } as any,
        );

        if (error) throw error;

        setSubmissions((prev) =>
          prev.filter((item) => item.id !== submissionId),
        );
        setAppNote("");
      } catch (err: any) {
        Alert.alert("Approval failed", err.message ?? "Unknown error");
      } finally {
        setAppProcessing(false);
        pan.setValue({ x: 0, y: 0 });
      }
    },
    [appNote, pan],
  );

  const handleDeny = useCallback(
    async (submissionId: string) => {
      try {
        setAppProcessing(true);
        const subToDeny = submissions.find((s) => s.id === submissionId);
        const { error } = await supabase.rpc(
          "rpc_deny_submission" as any,
          {
            p_submission_id: submissionId,
            p_reviewer_note: appNote.trim() || undefined,
          } as any,
        );

        if (error) throw error;

        // Log audit log for rejection notification
        if (subToDeny?.student?.id) {
          const questTitle = subToDeny.quest?.title || "Quest";
          await (supabase.from("audit_logs") as any).insert({
            actor_id: profile?.id,
            recipient_id: subToDeny.student.id,
            action: "quest_rejected",
            points_delta: 0,
            reason: appNote.trim()
              ? `Quest "${questTitle}" rejected: ${appNote.trim()}`
              : `Quest "${questTitle}" rejected by reviewer`,
          });
        }

        setSubmissions((prev) =>
          prev.filter((item) => item.id !== submissionId),
        );
        setAppNote("");
      } catch (err: any) {
        Alert.alert("Denial failed", err.message ?? "Unknown error");
      } finally {
        setAppProcessing(false);
        pan.setValue({ x: 0, y: 0 });
      }
    },
    [appNote, pan, profile?.id, submissions],
  );

  // Grant points handler
  async function handleGrantPoints() {
    if (!selectedMember) {
      Alert.alert(
        "Select a member",
        "Please select a member to award points to.",
      );
      return;
    }

    const numericPoints = parseInt(points, 10);
    if (isNaN(numericPoints) || numericPoints <= 0) {
      Alert.alert(
        "Invalid points",
        "Please enter a valid positive number of points.",
      );
      return;
    }

    if (!reason.trim()) {
      Alert.alert(
        "Reason Required 📋",
        "Staff must provide a clear reason for manual point grants for audit logging.",
      );
      return;
    }

    try {
      setGrantSubmitting(true);
      const { error } = await supabase.rpc(
        "rpc_staff_grant_points" as any,
        {
          p_recipient_id: selectedMember.id,
          p_points: numericPoints,
          p_reason: reason.trim(),
        } as any,
      );

      if (error) throw error;

      const grantedName = selectedMember.display_name;
      setReason("");
      setSelectedMember(null);
      setPoints("50");
      searchMembers(grantSearchQuery);

      Alert.alert(
        "Points Awarded! 🏅",
        `Successfully awarded +${numericPoints} PTS to ${grantedName}.\n\nAudit Record Logged:\n• Reason: "${reason.trim()}"\n• Granted By: Staff`,
        [{ text: "Done" }]
      );
    } catch (err: any) {
      Alert.alert("Point grant failed", err.message ?? "Unknown error");
    } finally {
      setGrantSubmitting(false);
    }
  }

  const rotate = useMemo(
    () =>
      pan.x.interpolate({
        inputRange: [-SCREEN_WIDTH / 2, 0, SCREEN_WIDTH / 2],
        outputRange: ["-10deg", "0deg", "10deg"],
        extrapolate: "clamp",
      }),
    [pan],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx > SWIPE_THRESHOLD && currentSubmission) {
            const subId = currentSubmission.id;
            Animated.spring(pan, {
              toValue: { x: SCREEN_WIDTH + 100, y: gesture.dy },
              useNativeDriver: false,
            }).start(() => handleApprove(subId));
          } else if (
            gesture.dx < -SWIPE_THRESHOLD &&
            currentSubmission
          ) {
            const subId = currentSubmission.id;
            Animated.spring(pan, {
              toValue: { x: -SCREEN_WIDTH - 100, y: gesture.dy },
              useNativeDriver: false,
            }).start(() => handleDeny(subId));
          } else {
            Animated.spring(pan, {
              toValue: { x: 0, y: 0 },
              friction: 5,
              useNativeDriver: false,
            }).start();
          }
        },
      }),
    [pan, currentSubmission, handleApprove, handleDeny],
  );

  const rotateAndTranslate = {
    transform: [{ rotate }, ...pan.getTranslateTransform()],
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {/* Header */}
      <View style={styles.headerTitleContainer}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
            Submissions & Grants
          </Text>
        </View>
      </View>

      {/* Tab Selector */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === "approve"
              ? { backgroundColor: STAFF_PRIMARY }
              : {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
          ]}
          onPress={() => setActiveTab("approve")}
        >
          <Ionicons
            name="checkmark-circle"
            size={16}
            color={activeTab === "approve" ? "#FFFFFF" : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === "approve" ? "#FFFFFF" : colors.text },
            ]}
          >
            Approvals
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === "grant"
              ? { backgroundColor: STAFF_PRIMARY }
              : {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
          ]}
          onPress={() => setActiveTab("grant")}
        >
          <Ionicons
            name="add-circle"
            size={16}
            color={activeTab === "grant" ? "#FFFFFF" : colors.textMuted}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === "grant" ? "#FFFFFF" : colors.text },
            ]}
          >
            Give Points
          </Text>
        </TouchableOpacity>
      </View>

      {/* Approval Tab Content */}
      {activeTab === "approve" && (
        <View style={{ flex: 1 }}>
          {appLoading ? (
            <View style={{ paddingHorizontal: 20, paddingTop: 16, gap: 12 }}>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : submissions.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyCard}>
                <Ionicons
                  name="checkmark-done-circle"
                  size={56}
                  color="#10B981"
                />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  All Caught Up!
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
              <Animated.View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.border,
                  },
                  rotateAndTranslate,
                ]}
                {...(panResponder?.panHandlers || {})}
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

                <Text style={[styles.proofLabel, { color: colors.textMuted, marginTop: 4 }]}>
                  Submitted Proof:
                </Text>
                <View
                  style={[
                    styles.proofBox,
                    {
                      backgroundColor: colors.inputBackground,
                      borderColor: colors.border,
                      padding: 14,
                      gap: 12,
                    },
                  ]}
                >
                  <ScrollView
                    nestedScrollEnabled
                    style={{ maxHeight: 90 }}
                    showsVerticalScrollIndicator={true}
                  >
                    <Text style={[styles.proofText, { color: colors.text }]}>
                      &quot;
                      {currentSubmission?.proof_text ||
                        "No description provided."}
                      &quot;
                    </Text>
                  </ScrollView>
                  {currentSubmission?.proof_image_url ? (
                    <TouchableOpacity
                      style={{
                        width: "100%",
                        height: 180,
                        borderRadius: 10,
                        overflow: "hidden",
                        position: "relative",
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                      onPress={() => setSelectedImageModalUri(currentSubmission.proof_image_url)}
                      activeOpacity={0.9}
                    >
                      <Image
                        source={{ uri: currentSubmission.proof_image_url }}
                        style={{
                          width: "100%",
                          height: "100%",
                          resizeMode: "cover",
                        }}
                      />
                      <View
                        style={{
                          position: "absolute",
                          top: 8,
                          left: 8,
                          backgroundColor: "rgba(15, 23, 42, 0.75)",
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 6,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Ionicons name="image-outline" size={13} color="#FFFFFF" />
                        <Text style={{ fontSize: 11, color: "#FFFFFF", fontWeight: "700" }}>
                          Photo Attached
                        </Text>
                      </View>
                      <View
                        style={{
                          position: "absolute",
                          bottom: 8,
                          right: 8,
                          backgroundColor: "rgba(15, 23, 42, 0.8)",
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                        }}
                      >
                        <Ionicons name="expand" size={13} color="#FFFFFF" />
                        <Text style={{ fontSize: 12, color: "#FFFFFF", fontWeight: "700" }}>
                          Tap to view fullscreen
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ) : null}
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
                  placeholder="Add optional note to member..."
                  placeholderTextColor={colors.textMuted}
                  value={appNote}
                  onChangeText={setAppNote}
                />

                <View style={styles.actionButtonsRow}>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.denyBtn]}
                    onPress={() => handleDeny(currentSubmission.id)}
                    disabled={appProcessing}
                  >
                    <Ionicons name="close" size={26} color="#EF4444" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, styles.approveBtn]}
                    onPress={() => handleApprove(currentSubmission.id)}
                    disabled={appProcessing}
                  >
                    <Ionicons name="checkmark" size={26} color="#10B981" />
                  </TouchableOpacity>
                </View>
              </Animated.View>
            </View>
          )}
        </View>
      )}

      {/* Give Points Tab Content */}
      {activeTab === "grant" && (
        <ScrollView
          contentContainerStyle={styles.grantContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.stepLabel, { color: colors.text }]}>
            1. Select Member:
          </Text>
          <View
            style={[
              styles.searchWrapper,
              {
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="search" size={20} color={colors.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Search member by name..."
              placeholderTextColor={colors.textMuted}
              value={grantSearchQuery}
              onChangeText={setGrantSearchQuery}
            />
          </View>

          {selectedMember ? (
            <View style={styles.selectedCard}>
              <View style={styles.selectedLeft}>
                <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                <View>
                  <Text style={styles.selectedName}>
                    {selectedMember.display_name}
                  </Text>
                  <Text style={styles.selectedPts}>
                    Current balance: {selectedMember.points_balance} pts
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setSelectedMember(null)}>
                <Text style={styles.changeBtn}>Change</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.studentsListContainer}>
              {grantSearching ? (
                <ActivityIndicator size="small" color={STAFF_PRIMARY} />
              ) : students.length === 0 ? (
                <Text style={styles.noMembersText}>No members found</Text>
              ) : (
                students.map((student) => (
                  <TouchableOpacity
                    key={student.id}
                    style={[
                      styles.studentRow,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => setSelectedMember(student)}
                  >
                    <View
                      style={[
                        styles.avatarMini,
                        { backgroundColor: STAFF_PRIMARY },
                      ]}
                    >
                      <Text style={styles.avatarInitial}>
                        {student.display_name?.[0].toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.studentInfo}>
                      <Text
                        style={[styles.studentName, { color: colors.text }]}
                      >
                        {student.display_name}
                      </Text>
                      <Text
                        style={[
                          styles.studentBalance,
                          { color: colors.textMuted },
                        ]}
                      >
                        Balance: {student.points_balance} pts
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          <Text
            style={[styles.stepLabel, { color: colors.text, marginTop: 24 }]}
          >
            2. Select Points Amount:
          </Text>
          <View style={styles.presetRow}>
            {PRESET_POINTS.map((preset) => (
              <TouchableOpacity
                key={preset}
                style={[
                  styles.presetChip,
                  { borderColor: colors.border },
                  points === preset.toString() && styles.presetChipSelected,
                  points === preset.toString() && {
                    backgroundColor: STAFF_PRIMARY,
                  },
                ]}
                onPress={() => setPoints(preset.toString())}
              >
                <Text
                  style={[
                    styles.presetText,
                    {
                      color:
                        points === preset.toString() ? "#FFFFFF" : colors.text,
                    },
                  ]}
                >
                  {preset}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View
            style={[
              styles.customInput,
              {
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <TextInput
              style={[{ color: colors.text, flex: 1 }]}
              placeholder="Or enter custom amount..."
              placeholderTextColor={colors.textMuted}
              value={points}
              onChangeText={setPoints}
              keyboardType="numeric"
            />
          </View>

          <Text style={[styles.stepLabel, { color: colors.text }]}>
            3. Audit Reason (Required):
          </Text>
          <TextInput
            style={[
              styles.reasonInput,
              {
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Why are these points being granted?"
            placeholderTextColor={colors.textMuted}
            value={reason}
            onChangeText={setReason}
            multiline
          />

          <TouchableOpacity
            style={[styles.grantBtn, { backgroundColor: STAFF_PRIMARY }]}
            onPress={handleGrantPoints}
            disabled={grantSubmitting}
          >
            {grantSubmitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="gift" size={18} color="#FFFFFF" />
                <Text style={styles.grantBtnText}>Grant Points</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* Floating Barcode Scanner Button */}
      <TouchableOpacity
        style={[styles.floatingCameraBtn, { backgroundColor: STAFF_PRIMARY }]}
        onPress={() => { setScannedActive(true); setScannerVisible(true); }}
        activeOpacity={0.85}
      >
        <Ionicons name="qr-code-outline" size={24} color="#FFFFFF" />
      </TouchableOpacity>

      {/* QR Scanner Modal */}
      <QRScannerModal
        visible={scannerVisible}
        onClose={() => setScannerVisible(false)}
        onScan={processBarcodeScanned}
        title="Scan Verification QR"
        subtitle="Align member QR code or enter code manually"
      />

      {/* Fullscreen Zoom Lightbox Modal */}
      <Modal
        visible={!!selectedImageModalUri}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSelectedImageModalUri(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#000000",
            justifyContent: "center",
            alignItems: "center",
            position: "relative",
          }}
        >
          <TouchableOpacity
            style={{
              position: "absolute",
              top: 50,
              right: 20,
              zIndex: 100000,
              backgroundColor: "rgba(255, 255, 255, 0.3)",
              padding: 10,
              borderRadius: 10,
            }}
            onPress={() => setSelectedImageModalUri(null)}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          >
            <Ionicons name="close" size={28} color="#FFFFFF" />
          </TouchableOpacity>
          {selectedImageModalUri ? (
            <ScrollView
              maximumZoomScale={5.0}
              minimumZoomScale={1.0}
              zoomScale={1.0}
              pinchGestureEnabled={true}
              scrollEnabled={true}
              centerContent={true}
              bouncesZoom={true}
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
              style={{ width: Dimensions.get("window").width, height: Dimensions.get("window").height }}
              contentContainerStyle={{ flex: 1, justifyContent: "center", alignItems: "center" }}
            >
              <Image
                source={{ uri: selectedImageModalUri }}
                style={{
                  width: Dimensions.get("window").width,
                  height: Dimensions.get("window").height * 0.85,
                  resizeMode: "contain",
                }}
              />
            </ScrollView>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerTitleContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    marginBottom: 16,
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },
  tabContainer: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 16,
    gap: 10,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  tabActive: {},
  tabText: {
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },

  // Approval styles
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
    borderRadius: 10,
    padding: 32,
    alignItems: "center",
    borderWidth: 1,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 18,
  },
  refreshBtn: {
    flexDirection: "row",
    backgroundColor: "#10B981",
    borderRadius: 12,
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
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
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
    borderRadius: 6,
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
    borderRadius: 6,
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
    borderRadius: 6,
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
    borderRadius: 6,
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
    borderRadius: 14,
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

  // Give Points styles
  grantContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  stepLabel: {
    fontSize: 15,
    fontWeight: "700",
    marginTop: 14,
    marginBottom: 10,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1.5,
    height: 46,
    paddingHorizontal: 14,
    marginBottom: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    padding: 0,
  },
  studentsListContainer: {
    marginBottom: 12,
  },
  noMembersText: {
    fontSize: 13,
    fontStyle: "italic",
    textAlign: "center",
    marginVertical: 8,
  },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  avatarMini: {
    width: 38,
    height: 38,
    borderRadius: 9999,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarInitial: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 15,
    fontWeight: "700",
  },
  studentBalance: {
    fontSize: 12,
    marginTop: 2,
  },
  selectedCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderRadius: 10,
    padding: 16,
    borderWidth: 1.2,
    borderColor: "#10B981",
    marginBottom: 16,
  },
  selectedLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  selectedName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  selectedPts: {
    fontSize: 12,
    color: "#A7F3D0",
    marginTop: 2,
  },
  changeBtn: {
    color: "#34D399",
    fontWeight: "700",
    fontSize: 13,
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  presetChip: {
    flex: 1,
    height: 44,
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  presetChipSelected: {
    backgroundColor: STAFF_PRIMARY,
    borderColor: STAFF_PRIMARY,
  },
  presetText: {
    fontSize: 14,
    fontWeight: "700",
  },
  customInput: {
    borderRadius: 8,
    borderWidth: 1,
    height: 46,
    paddingHorizontal: 14,
    fontSize: 14,
    marginBottom: 16,
  },
  reasonInput: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
    fontSize: 14,
    textAlignVertical: "top",
    height: 90,
    marginBottom: 24,
  },
  grantBtn: {
    flexDirection: "row",
    borderRadius: 12,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    shadowColor: STAFF_PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  grantBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  floatingCameraBtn: {
    position: "absolute",
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: STAFF_PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
});

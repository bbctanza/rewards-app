import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { QRScannerModal } from "@/components/ui/qr-scanner-modal";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "@/utils/alert";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Modal,
  PanResponder,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { WebPullToRefresh } from "@/components/ui/web-pull-to-refresh";
import type { Database } from "@/types/database";

type QuestRow = Database["public"]["Tables"]["quests"]["Row"];

const ADMIN_PRIMARY = "#EF4444";

// Swipeable Quest Card — matches rewards.tsx pattern exactly
function SwipeableCatalogCard({
  item,
  onPress,
  onDelete,
  onArchive,
  children,
}: {
  item: QuestRow;
  onPress: () => void;
  onDelete: () => void;
  onArchive: () => void;
  children: React.ReactNode;
}) {
  const pan = useRef(new Animated.ValueXY()).current;
  const [swipingDir, setSwipingDir] = useState<"left" | "right" | null>(null);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 30 && Math.abs(gestureState.dy) < 15;
      },
      onPanResponderMove: (_, gestureState) => {
        pan.setValue({ x: gestureState.dx, y: 0 });
        if (gestureState.dx < -50) setSwipingDir("left");
        else if (gestureState.dx > 50) setSwipingDir("right");
        else setSwipingDir(null);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -160) {
          Animated.timing(pan, { toValue: { x: -400, y: 0 }, duration: 180, useNativeDriver: true }).start(() => {
            onDelete();
            pan.setValue({ x: 0, y: 0 });
            setSwipingDir(null);
          });
        } else if (gestureState.dx > 160) {
          Animated.timing(pan, { toValue: { x: 400, y: 0 }, duration: 180, useNativeDriver: true }).start(() => {
            onArchive();
            pan.setValue({ x: 0, y: 0 });
            setSwipingDir(null);
          });
        } else {
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: true }).start(() => {
            setSwipingDir(null);
          });
        }
      },
    })
  ).current;

  return (
    <View style={{ marginBottom: 12, borderRadius: 10, overflow: "hidden" }}>
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: swipingDir === "left" ? "#EF4444" : swipingDir === "right" ? "#F59E0B" : "transparent",
            borderRadius: 10,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 20,
          },
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, opacity: swipingDir === "right" ? 1 : 0 }}>
          <Ionicons name="archive-outline" size={22} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 13 }}>Archive (15d)</Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, opacity: swipingDir === "left" ? 1 : 0 }}>
          <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 13 }}>Delete</Text>
          <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
        </View>
      </View>

      <Animated.View {...panResponder.panHandlers} style={{ transform: pan.getTranslateTransform() }}>
        <TouchableOpacity activeOpacity={0.95} onPress={onPress}>
          {children}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

export default function AdminQuestsScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<"quests" | "submissions" | "archived">("quests");
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // Quests State
  const [quests, setQuests] = useState<QuestRow[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingQuest, setEditingQuest] = useState<QuestRow | null>(null);

  // Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pointsReward, setPointsReward] = useState("100");
  const [claimType, setClaimType] = useState<"auto" | "proof_submission" | "staff_grant">("proof_submission");
  const [maxCompletions, setMaxCompletions] = useState("");
  const [expiryOption, setExpiryOption] = useState<"none" | "7" | "30" | "90">("none");
  const [isActive, setIsActive] = useState(true);
  const [imageUrl, setImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Submissions State
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [actionProcessing, setActionProcessing] = useState(false);

  // Scanner Modal State
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scannedActive, setScannedActive] = useState(true);

  // Undo Timer & Banner State
  const [hiddenItemIds, setHiddenItemIds] = useState<Set<string>>(new Set());
  const [undoBanner, setUndoBanner] = useState<{
    item: QuestRow;
    action: "delete" | "archive";
    secondsLeft: number;
  } | null>(null);
  const undoTimerRef = useRef<any>(null);
  const countdownIntervalRef = useRef<any>(null);

  // Barcode / QR Processing
  const processBarcodeScanned = useCallback(
    (scannedVal: string) => {
      if (!scannedActive) return;
      setScannedActive(false);
      const raw = scannedVal.trim();
      if (!raw) {
        setScannedActive(true);
        return;
      }

      // 1. Check if this is a Quest Barcode (QST- prefix)
      if (raw.toUpperCase().startsWith("QST-")) {
        const questIdPrefix = raw.toUpperCase().replace(/^QST-/, "");
        const matchedQuest = quests.find(
          (q) => q.is_active && q.id.toUpperCase().startsWith(questIdPrefix)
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
          `Quest: "${matchedQuest.title}"\nReward: +${matchedQuest.points_reward} PTS\nType: Verification Barcode\n\nPoints must be awarded to a member. Redirecting to Give Points flow...`,
          [
            {
              text: "Cancel",
              style: "cancel",
              onPress: () => setScannedActive(true),
            },
            {
              text: "Proceed to Award ✨",
              onPress: () => {
                setScannedActive(true);
                router.navigate({
                  pathname: "/staff/submissions",
                  params: {
                    tab: "grant",
                    points: String(matchedQuest.points_reward),
                    reason: `Completed quest: "${matchedQuest.title}" (Verification Barcode)`,
                  },
                });
              },
            },
          ]
        );
        return;
      }

      // 2. Otherwise check for Prize Redemptions or redirect to Rewards Scanner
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
    [quests, scannedActive, router]
  );

  const fetchQuests = useCallback(async () => {
    try {
      const { data, error } = await supabase.from("quests").select("*").order("created_at", { ascending: false });
      if (!error && data) {
        setQuests(data);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const fetchSubmissions = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("proof_submissions")
        .select(`
          id,
          status,
          proof_text,
          proof_image_url,
          rejection_reason,
          created_at,
          student:profiles!student_id(id, display_name, avatar_url),
          quest:quests!quest_id(id, title, points_reward)
        `)
        .order("created_at", { ascending: false });

      if (!error && data) {
        setSubmissions(data);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadAllData = useCallback(async () => {
    await Promise.all([fetchQuests(), fetchSubmissions()]);
  }, [fetchQuests, fetchSubmissions]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
  }, [loadAllData]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Quests filtering split into active catalog vs archived/deleted
  const activeQuests = useMemo(() => {
    return quests.filter(
      (q) => !q.is_deleted && !q.archived_at && !hiddenItemIds.has(q.id)
    );
  }, [quests, hiddenItemIds]);

  const archivedQuests = useMemo(() => {
    return quests.filter(
      (q) => (q.is_deleted || !!q.archived_at) && !hiddenItemIds.has(q.id)
    );
  }, [quests, hiddenItemIds]);

  const filteredQuests = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return activeQuests;
    return activeQuests.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q))
    );
  }, [activeQuests, searchQuery]);

  const filteredArchivedQuests = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return archivedQuests;
    return archivedQuests.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q))
    );
  }, [archivedQuests, searchQuery]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return submissions;
    return submissions.filter((sub) => {
      const name = (sub.student?.display_name ?? "").toLowerCase();
      const qTitle = (sub.quest?.title ?? "").toLowerCase();
      return name.includes(q) || qTitle.includes(q);
    });
  }, [submissions, searchQuery]);

  // --- Soft Delete & Archive Helpers ---
  const clearUndoTimer = () => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    undoTimerRef.current = null;
    countdownIntervalRef.current = null;
  };

  const handleInitiateDelete = (item: QuestRow) => {
    clearUndoTimer();
    setHiddenItemIds((prev) => new Set(prev).add(item.id));
    setUndoBanner({ item, action: "delete", secondsLeft: 5 });

    countdownIntervalRef.current = setInterval(() => {
      setUndoBanner((prev) => {
        if (!prev || prev.secondsLeft <= 1) return prev;
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);

    undoTimerRef.current = setTimeout(async () => {
      clearUndoTimer();
      setUndoBanner(null);
      try {
        const { error } = await (supabase as any).rpc("rpc_soft_delete_quest", {
          p_quest_id: item.id,
        });
        if (error) throw error;
        await fetchQuests();
      } catch (err: any) {
        Alert.alert("Error", err.message || "Failed to delete quest.");
        await fetchQuests();
      } finally {
        setHiddenItemIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }
    }, 5000);
  };

  const handleInitiateArchive = (item: QuestRow) => {
    clearUndoTimer();
    setHiddenItemIds((prev) => new Set(prev).add(item.id));
    setUndoBanner({ item, action: "archive", secondsLeft: 5 });

    countdownIntervalRef.current = setInterval(() => {
      setUndoBanner((prev) => {
        if (!prev || prev.secondsLeft <= 1) return prev;
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);

    undoTimerRef.current = setTimeout(async () => {
      clearUndoTimer();
      setUndoBanner(null);
      try {
        const { error } = await (supabase as any).rpc("rpc_archive_quest", {
          p_quest_id: item.id,
        });
        if (error) throw error;
        await fetchQuests();
      } catch (err: any) {
        Alert.alert("Error", err.message || "Failed to archive quest.");
        await fetchQuests();
      } finally {
        setHiddenItemIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }
    }, 5000);
  };

  const handlePerformUndo = () => {
    if (!undoBanner) return;
    const restoredId = undoBanner.item.id;
    clearUndoTimer();
    setUndoBanner(null);
    setHiddenItemIds((prev) => {
      const next = new Set(prev);
      next.delete(restoredId);
      return next;
    });
  };

  const handleRestoreQuest = async (item: QuestRow) => {
    try {
      const { error } = await (supabase as any).rpc("rpc_restore_quest", {
        p_quest_id: item.id,
      });
      if (error) throw error;
      Alert.alert("Restored", `"${item.title}" has been restored to active catalog.`);
      await fetchQuests();
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to restore quest.");
    }
  };

  const handlePermanentDeleteQuest = (item: QuestRow) => {
    Alert.alert(
      "Permanently Delete Quest?",
      `Are you sure you want to permanently delete "${item.title}"? This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Permanently",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase.from("quests").delete().eq("id", item.id);
              if (error) throw error;
              Alert.alert("Deleted", `"${item.title}" was permanently removed.`);
              await fetchQuests();
            } catch (err: any) {
              Alert.alert("Error", err.message || "Failed to delete quest permanently.");
            }
          },
        },
      ]
    );
  };

  // --- Modal Form Handlers ---
  const openCreateModal = () => {
    setEditingQuest(null);
    setTitle("");
    setDescription("");
    setPointsReward("50");
    setIsActive(true);
    setClaimType("auto");
    setMaxCompletions("");
    setExpiryOption("none");
    setImageUrl("");
    setModalVisible(true);
  };

  const openEditModal = (item: QuestRow) => {
    setEditingQuest(item);
    setTitle(item.title);
    setDescription(item.description ?? "");
    setPointsReward(item.points_reward.toString());
    setIsActive(item.is_active);
    setClaimType(item.claim_type ?? "auto");
    setMaxCompletions((item as any).max_completions_per_user?.toString() ?? "");
    setImageUrl(item.image_url ?? "");
    if (item.expires_at) {
      setExpiryOption("30");
    } else {
      setExpiryOption("none");
    }
    setModalVisible(true);
  };

  const handleSaveQuest = async () => {
    if (!title.trim()) {
      Alert.alert("Missing Title", "Please enter a quest title.");
      return;
    }
    const pts = parseInt(pointsReward, 10);
    if (isNaN(pts) || pts <= 0) {
      Alert.alert("Invalid Points", "Please enter a valid points amount.");
      return;
    }

    let calculatedExpiresAt: string | null = null;
    if (expiryOption !== "none") {
      const days = parseInt(expiryOption, 10);
      const d = new Date();
      d.setDate(d.getDate() + days);
      calculatedExpiresAt = d.toISOString();
    }

    const maxCompVal = maxCompletions.trim() ? parseInt(maxCompletions, 10) : null;

    setSubmitting(true);
    try {
      if (editingQuest) {
        const { error } = await (supabase.from("quests") as any)
          .update({
            title: title.trim(),
            description: description.trim() || null,
            points_reward: pts,
            is_active: isActive,
            claim_type: claimType,
            max_completions_per_user: maxCompVal,
            expires_at: calculatedExpiresAt,
            image_url: imageUrl.trim() || null,
          })
          .eq("id", editingQuest.id);
        if (error) throw error;
        Alert.alert("Updated!", "Quest updated successfully.");
      } else {
        const { error } = await (supabase.from("quests") as any).insert({
          title: title.trim(),
          description: description.trim() || null,
          points_reward: pts,
          is_active: isActive,
          claim_type: claimType,
          max_completions_per_user: maxCompVal,
          expires_at: calculatedExpiresAt,
          image_url: imageUrl.trim() || null,
          created_by: profile?.id ?? "00000000-0000-0000-0000-000000000000",
        });
        if (error) throw error;
        Alert.alert("Created!", "New quest created successfully.");
      }
      setModalVisible(false);
      fetchQuests();
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to save quest.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteFromDrawer = () => {
    if (!editingQuest) return;
    Alert.alert("Delete Quest", `Move "${editingQuest.title}" to trash?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          setModalVisible(false);
          handleInitiateDelete(editingQuest);
        },
      },
    ]);
  };

  // Proof Submission Review Handlers
  const handleReviewSubmission = async (status: "approved" | "rejected", reason?: string) => {
    if (!selectedSubmission) return;
    setActionProcessing(true);

    try {
      const { error } = await (supabase.from("proof_submissions") as any)
        .update({
          status,
          reviewed_at: new Date().toISOString(),
          reviewed_by: profile?.id,
          rejection_reason: reason || null,
        })
        .eq("id", selectedSubmission.id);

      if (error) throw error;

      if (status === "approved") {
        const questPts = selectedSubmission.quest?.points_reward ?? 0;
        const studentId = selectedSubmission.student?.id;

        if (studentId && questPts > 0) {
          const { data: studentProf } = await (supabase
            .from("profiles") as any)
            .select("points_balance")
            .eq("id", studentId)
            .single();

          const currentPts = studentProf?.points_balance ?? 0;
          await (supabase
            .from("profiles") as any)
            .update({ points_balance: currentPts + questPts })
            .eq("id", studentId);
        }
      } else if (status === "rejected") {
        const studentId = selectedSubmission.student?.id;
        const questTitle = selectedSubmission.quest?.title || "Quest";
        if (studentId) {
          await (supabase.from("audit_logs") as any).insert({
            actor_id: profile?.id,
            recipient_id: studentId,
            action: "quest_rejected",
            points_delta: 0,
            reason: reason?.trim()
              ? `Quest "${questTitle}" rejected: ${reason.trim()}`
              : `Quest "${questTitle}" rejected by administrator`,
          });
        }
      }

      Alert.alert(
        status === "approved" ? "Submission Approved! 🎉" : "Submission Rejected",
        status === "approved"
          ? `Points awarded to ${selectedSubmission.student?.display_name ?? "student"}.`
          : "Rejection decision recorded."
      );

      setDetailModalVisible(false);
      fetchSubmissions();
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to update submission status.");
    } finally {
      setActionProcessing(false);
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor={ADMIN_PRIMARY}>
      {/* Page Title & Header */}
      <View style={styles.headerTitleContainer}>
        <View style={styles.headerTopRow}>
          <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>Quests</Text>
          {activeTab === "quests" && (
            <TouchableOpacity
              style={[styles.createHeaderBtn, { backgroundColor: ADMIN_PRIMARY }]}
              onPress={openCreateModal}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.createHeaderBtnText}>New Quest</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Tab Segment Switcher */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === "quests"
                ? { backgroundColor: ADMIN_PRIMARY }
                : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
            ]}
            onPress={() => setActiveTab("quests")}
          >
            <Text style={[styles.tabPillText, { color: activeTab === "quests" ? "#FFFFFF" : colors.text }]}>
              Quests ({activeQuests.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === "submissions"
                ? { backgroundColor: ADMIN_PRIMARY }
                : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
            ]}
            onPress={() => setActiveTab("submissions")}
          >
            <Text style={[styles.tabPillText, { color: activeTab === "submissions" ? "#FFFFFF" : colors.text }]}>
              Submissions ({submissions.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === "archived"
                ? { backgroundColor: ADMIN_PRIMARY }
                : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
            ]}
            onPress={() => setActiveTab("archived")}
          >
            <Text style={[styles.tabPillText, { color: activeTab === "archived" ? "#FFFFFF" : colors.text }]}>
              Archived ({archivedQuests.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Catalog View */}
      {activeTab === "quests" && (
        <FlatList
          data={filteredQuests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ADMIN_PRIMARY} />}
          ListHeaderComponent={
            <View style={styles.searchBarContainer}>
              <View style={[styles.searchBar, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                <Ionicons name="search-outline" size={20} color={colors.textMuted} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Search quests by title..."
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="compass-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Active Quests</Text>
            </View>
          }
          renderItem={({ item }) => {
            const claimTypeLabel =
              item.claim_type === "proof_submission"
                ? "PROOF REQUIRED"
                : item.claim_type === "staff_grant"
                ? "STAFF GRANT"
                : "INSTANT CLAIM";
            return (
              <SwipeableCatalogCard
                item={item}
                onPress={() => openEditModal(item)}
                onDelete={() => handleInitiateDelete(item)}
                onArchive={() => handleInitiateArchive(item)}
              >
                <View
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.cardBackground,
                      borderColor: colors.border,
                      opacity: item.is_active ? 1 : 0.65,
                      marginBottom: 0,
                    },
                  ]}
                >
                  <View style={styles.cardHeader}>
                    <View style={[styles.iconBox, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                      <Ionicons name="compass-outline" size={22} color={ADMIN_PRIMARY} />
                    </View>
                    <View style={styles.infoCol}>
                      <Text style={[styles.titleText, { color: colors.text }]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={[styles.ptsText, { color: ADMIN_PRIMARY }]}>+{item.points_reward} PTS</Text>
                    </View>
                    <TouchableOpacity onPress={() => openEditModal(item)} style={{ padding: 4 }}>
                      <Ionicons name="create-outline" size={20} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {item.description ? (
                    <Text style={[styles.descText, { color: colors.textMuted }]} numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}

                  <View style={[styles.metaFooter, { borderTopColor: "rgba(150, 150, 150, 0.08)" }]}>
                    <Text style={[styles.metaTagText, { color: item.is_active ? "#10B981" : "#EF4444" }]}>
                      {item.is_active ? "ACTIVE" : "INACTIVE"}
                    </Text>
                    <Text style={[styles.dotSeparator, { color: colors.textMuted }]}>•</Text>
                    <Text style={[styles.metaTagText, { color: ADMIN_PRIMARY }]}>
                      {item.points_reward} PTS
                    </Text>
                    <Text style={[styles.dotSeparator, { color: colors.textMuted }]}>•</Text>
                    <Text style={[styles.metaTagText, { color: "#3B82F6" }]}>
                      {claimTypeLabel}
                    </Text>
                    {item.expires_at && (
                      <>
                        <Text style={[styles.dotSeparator, { color: colors.textMuted }]}>•</Text>
                        <Text style={[styles.metaTagText, { color: "#F59E0B" }]}>
                          EXP: {new Date(item.expires_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </Text>
                      </>
                    )}
                  </View>
                </View>
              </SwipeableCatalogCard>
            );
          }}
        />
      )}

      {/* Proof Submissions View */}
      {activeTab === "submissions" && (
        <FlatList
          data={filteredSubmissions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ADMIN_PRIMARY} />}
          ListHeaderComponent={
            <View style={styles.searchBarContainer}>
              <View style={[styles.searchBar, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                <Ionicons name="search-outline" size={20} color={colors.textMuted} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Search by student or quest title..."
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="documents-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Proof Submissions</Text>
            </View>
          }
          renderItem={({ item }) => {
            const studentName = item.student?.display_name ?? "Unknown Student";
            const questTitle = item.quest?.title ?? "Quest";
            const points = item.quest?.points_reward ?? 0;
            const status = item.status ?? "pending";
            const isPending = status === "pending";
            const isApproved = status === "approved";
            const isRejected = status === "rejected";

            return (
              <TouchableOpacity
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => {
                  setSelectedSubmission(item);
                  setDetailModalVisible(true);
                }}
                activeOpacity={0.8}
              >
                <View style={styles.cardHeader}>
                  <View
                    style={[
                      styles.avatarCircle,
                      { backgroundColor: "rgba(59, 130, 246, 0.15)" },
                    ]}
                  >
                    <Ionicons name="person" size={20} color="#3B82F6" />
                  </View>
                  <View style={styles.infoCol}>
                    <Text style={[styles.titleText, { color: colors.text }]} numberOfLines={1}>
                      {studentName}
                    </Text>
                    <Text style={[styles.descText, { color: colors.textMuted }]} numberOfLines={1}>
                      {questTitle} • +{points} PTS
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: isApproved
                          ? "rgba(16, 185, 129, 0.12)"
                          : isRejected
                          ? "rgba(239, 68, 68, 0.12)"
                          : "rgba(245, 158, 11, 0.12)",
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: isApproved ? "#10B981" : isRejected ? "#EF4444" : "#F59E0B",
                        fontSize: 10,
                        fontWeight: "800",
                      }}
                    >
                      {status.toUpperCase()}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Archived Quests View */}
      {activeTab === "archived" && (
        <FlatList
          data={filteredArchivedQuests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ADMIN_PRIMARY} />}
          ListHeaderComponent={
            <View style={styles.searchBarContainer}>
              <View style={[styles.searchBar, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                <Ionicons name="search-outline" size={20} color={colors.textMuted} />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Search archived quests..."
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="archive-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Archived Quests</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border, opacity: 0.85 }]}>
              <View style={styles.cardHeader}>
                <View style={[styles.iconBox, { backgroundColor: "rgba(245, 158, 11, 0.12)" }]}>
                  <Ionicons name="archive-outline" size={22} color="#F59E0B" />
                </View>
                <View style={styles.infoCol}>
                  <Text style={[styles.titleText, { color: colors.text }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.ptsText, { color: "#F59E0B" }]}>+{item.points_reward} PTS</Text>
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.actionBtnIcon, { backgroundColor: "rgba(16, 185, 129, 0.12)" }]}
                    onPress={() => handleRestoreQuest(item)}
                  >
                    <Ionicons name="refresh" size={16} color="#10B981" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtnIcon, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}
                    onPress={() => handlePermanentDeleteQuest(item)}
                  >
                    <Ionicons name="trash" size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>

              {item.description ? (
                <Text style={[styles.descText, { color: colors.textMuted }]} numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}

              <View style={[styles.metaFooter, { borderTopColor: "rgba(150, 150, 150, 0.08)" }]}>
                <Text style={[styles.metaTagText, { color: "#F59E0B" }]}>
                  {item.is_deleted ? "TRASHED" : "ARCHIVED (15d Auto-Delete)"}
                </Text>
              </View>
            </View>
          )}
        />
      )}
      </WebPullToRefresh>

      {/* Floating 5-Second Undo Banner */}
      {undoBanner && (
        <View style={styles.undoFloatingBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.undoTitleText}>
              {undoBanner.action === "delete" ? "Quest moved to trash" : "Quest archived (15d auto-delete)"}
            </Text>
            <Text style={styles.undoSubText} numberOfLines={1}>
              &quot;{undoBanner.item.title}&quot;
            </Text>
          </View>
          <TouchableOpacity style={styles.undoBtn} onPress={handlePerformUndo}>
            <Ionicons name="arrow-undo-outline" size={16} color="#FFFFFF" />
            <Text style={styles.undoBtnText}>UNDO ({undoBanner.secondsLeft}s)</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Floating Barcode Scanner FAB */}
      <TouchableOpacity
        style={[styles.floatingCameraBtn, { backgroundColor: ADMIN_PRIMARY }]}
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

      {/* Quest Creation / Edit Drawer Modal */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <TouchableOpacity style={styles.drawerOverlay} activeOpacity={1} onPress={() => setModalVisible(false)}>
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.drawerContent, { backgroundColor: colors.cardBackground, paddingBottom: Math.max(insets.bottom, 16) }]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <ScrollView contentContainerStyle={styles.drawerScrollContent} showsVerticalScrollIndicator={false}>
              {/* Header with Title, Trash & Close */}
              <View style={styles.drawerHeader}>
                <Text style={[styles.drawerTitle, { color: colors.text }]}>
                  {editingQuest ? "Edit Quest" : "Create New Quest"}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  {editingQuest && (
                    <TouchableOpacity onPress={handleDeleteFromDrawer} style={{ padding: 4 }}>
                      <Ionicons name="trash-outline" size={22} color="#EF4444" />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => setModalVisible(false)} style={{ padding: 4 }}>
                    <Ionicons name="close" size={22} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Title & Active Switch Side-by-Side */}
              <View style={styles.titleSwitchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Quest Title</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="e.g. Complete 5 Code Reviews"
                    placeholderTextColor={colors.textMuted}
                    value={title}
                    onChangeText={setTitle}
                  />
                </View>
                <View style={styles.switchCol}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Active</Text>
                  <Switch
                    value={isActive}
                    onValueChange={setIsActive}
                    trackColor={{ false: colors.border, true: ADMIN_PRIMARY }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              {/* Points & Limit / User 2-Column Row */}
              <View style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Points Reward</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="50"
                    keyboardType="numeric"
                    placeholderTextColor={colors.textMuted}
                    value={pointsReward}
                    onChangeText={setPointsReward}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Limit / User</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="∞ or 1"
                    keyboardType="numeric"
                    placeholderTextColor={colors.textMuted}
                    value={maxCompletions}
                    onChangeText={setMaxCompletions}
                  />
                </View>
              </View>

              {/* Claim Type Selector */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Claim Type</Text>
              <View style={styles.expiryPillRow}>
                {([
                  { value: "auto" as const, label: "Instant" },
                  { value: "staff_grant" as const, label: "Staff Grant" },
                  { value: "proof_submission" as const, label: "Proof Req." },
                ] as const).map(({ value, label }) => {
                  const isSelected = claimType === value;
                  return (
                    <TouchableOpacity
                      key={value}
                      style={[
                        styles.expiryPill,
                        { flex: 1, alignItems: "center", justifyContent: "center" },
                        isSelected
                          ? { backgroundColor: ADMIN_PRIMARY }
                          : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
                      ]}
                      onPress={() => setClaimType(value)}
                    >
                      <Text style={[styles.expiryPillText, { color: isSelected ? "#FFFFFF" : colors.text }]} numberOfLines={1}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Description</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    color: colors.text,
                    height: 72,
                    textAlignVertical: "top",
                    paddingTop: 8,
                  },
                ]}
                placeholder="Quest details & guidelines..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />

              {/* Compact Expiration Pill Selector */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Expiration Duration</Text>
              <View style={styles.expiryPillRow}>
                {(["none", "7", "30", "90"] as const).map((opt) => {
                  const isSelected = expiryOption === opt;
                  const label = opt === "none" ? "No Expiry" : `${opt} Days`;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.expiryPill,
                        { flex: 1, alignItems: "center", justifyContent: "center" },
                        isSelected
                          ? { backgroundColor: ADMIN_PRIMARY }
                          : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
                      ]}
                      onPress={() => setExpiryOption(opt)}
                    >
                      <Text style={[styles.expiryPillText, { color: isSelected ? "#FFFFFF" : colors.text }]} numberOfLines={1}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: ADMIN_PRIMARY }]}
                onPress={handleSaveQuest}
                disabled={submitting}
                activeOpacity={0.8}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBtnText}>{editingQuest ? "Save Changes" : "Create Quest"}</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Proof Submission Review Detail Modal */}
      <Modal visible={detailModalVisible} transparent animationType="fade" onRequestClose={() => setDetailModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Proof Submission</Text>
              <TouchableOpacity onPress={() => setDetailModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {selectedSubmission && (
              <ScrollView style={{ maxHeight: 400 }}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Student</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>
                  {selectedSubmission.student?.display_name ?? "Unknown"}
                </Text>

                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Quest</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>
                  {selectedSubmission.quest?.title ?? "Quest"} (+{selectedSubmission.quest?.points_reward ?? 0} PTS)
                </Text>

                {selectedSubmission.proof_text ? (
                  <>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Proof Note</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {selectedSubmission.proof_text}
                    </Text>
                  </>
                ) : null}

                {selectedSubmission.proof_image_url ? (
                  <>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Proof Image</Text>
                    <Image source={{ uri: selectedSubmission.proof_image_url }} style={styles.proofImgPreview} />
                  </>
                ) : null}

                {selectedSubmission.status === "pending" && (
                  <View style={styles.reviewBtnRow}>
                    <TouchableOpacity
                      style={[styles.reviewBtn, { backgroundColor: "#10B981" }]}
                      onPress={() => handleReviewSubmission("approved")}
                      disabled={actionProcessing}
                    >
                      {actionProcessing ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.reviewBtnText}>Approve & Grant PTS</Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.reviewBtn, { backgroundColor: "#EF4444" }]}
                      onPress={() => handleReviewSubmission("rejected", "Incomplete proof")}
                      disabled={actionProcessing}
                    >
                      <Text style={styles.reviewBtnText}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerTitleContainer: { paddingHorizontal: 20, paddingTop: 16, marginBottom: 16 },
  headerTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },
  createHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 6,
  },
  createHeaderBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  tabContainer: { flexDirection: "row", gap: 10 },
  tabPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6 },
  tabPillText: { fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  searchBarContainer: { marginBottom: 16 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    padding: 0,
  },
  card: { borderRadius: 10, padding: 16, borderWidth: 1 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  iconBox: { width: 44, height: 44, borderRadius: 6, justifyContent: "center", alignItems: "center" },
  infoCol: { flex: 1 },
  titleText: { fontSize: 16, fontWeight: "800", fontFamily: "Inter_700Bold" },
  ptsText: { fontSize: 13, fontWeight: "800", fontFamily: "Inter_700Bold", marginTop: 2 },
  descText: { fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 18 },
  metaFooter: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 10,
    flexWrap: "wrap",
    gap: 6,
  },
  metaTagText: { fontSize: 11, fontWeight: "800", fontFamily: "Inter_700Bold" },
  dotSeparator: { fontSize: 14, fontWeight: "700" },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  avatarCircle: { width: 42, height: 42, borderRadius: 9999, justifyContent: "center", alignItems: "center" },
  emptyCard: { padding: 40, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 10, marginTop: 20 },
  emptyTitle: { fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold" },
  actionBtnIcon: { width: 34, height: 34, borderRadius: 6, justifyContent: "center", alignItems: "center" },
  undoFloatingBanner: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: "#1E293B",
    borderRadius: 6,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 8,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    zIndex: 9999,
  },
  undoTitleText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  undoSubText: { color: "#94A3B8", fontSize: 11, marginTop: 1 },
  undoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: ADMIN_PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  undoBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  drawerOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  drawerContent: { borderTopLeftRadius: 21, borderTopRightRadius: 21, paddingTop: 12, maxHeight: "85%" },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  drawerScrollContent: { paddingHorizontal: 20, paddingBottom: 24 },
  drawerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(150, 150, 150, 0.15)",
  },
  drawerTitle: { fontSize: 20, fontWeight: "800", fontFamily: "Inter_800ExtraBold" },
  titleSwitchRow: { flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 2 },
  switchCol: { alignItems: "center", justifyContent: "center" },
  inputLabel: { fontSize: 12, fontWeight: "700", fontFamily: "Inter_700Bold", marginTop: 10, marginBottom: 4 },
  input: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 14, height: 46, fontSize: 14, fontFamily: "Inter_500Medium" },
  expiryPillRow: { flexDirection: "row", gap: 8, marginTop: 4, marginBottom: 8 },
  expiryPill: { flex: 1, height: 38, borderRadius: 6, justifyContent: "center", alignItems: "center" },
  expiryPillText: { fontSize: 12, fontWeight: "700", fontFamily: "Inter_700Bold" },
  photoContainer: { height: 52, marginTop: 4, marginBottom: 4, justifyContent: "center" },
  photoPreviewBox: {
    height: 52,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  photoPreviewText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  saveBtn: { height: 52, borderRadius: 12, justifyContent: "center", alignItems: "center", marginTop: 22, marginBottom: 8 },
  saveBtnText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800", fontFamily: "Inter_700Bold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", paddingHorizontal: 20 },
  modalCard: { borderRadius: 14, padding: 20, borderWidth: 1 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: "800", fontFamily: "Inter_800ExtraBold" },
  detailLabel: { fontSize: 11, fontWeight: "700", fontFamily: "Inter_700Bold", marginTop: 10 },
  detailValue: { fontSize: 14, fontFamily: "Inter_500Medium", marginTop: 2 },
  proofImgPreview: { width: "100%", height: 180, borderRadius: 10, marginTop: 6, marginBottom: 10 },
  reviewBtnRow: { flexDirection: "row", gap: 10, marginTop: 20 },
  reviewBtn: { flex: 1, height: 46, borderRadius: 6, justifyContent: "center", alignItems: "center" },
  reviewBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "800", fontFamily: "Inter_700Bold" },
  floatingCameraBtn: {
    position: "absolute",
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 99,
  },
  scannerModalScreen: {
    flex: 1,
    paddingHorizontal: 20,
  },
  scannerHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
  },
  scannerHeaderTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  cameraBoxContainer: {
    flex: 1,
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 20,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1E293B",
  },
  viewfinderOverlay: {
    position: "absolute",
    bottom: 24,
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
});

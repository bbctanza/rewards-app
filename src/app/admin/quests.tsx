import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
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
import type { Database } from "@/types/database";

type QuestRow = Database["public"]["Tables"]["quests"]["Row"];

const ADMIN_PRIMARY = "#EF4444";

export default function AdminQuestsScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<"quests" | "submissions">("quests");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Quests State
  const [quests, setQuests] = useState<QuestRow[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingQuest, setEditingQuest] = useState<QuestRow | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pointsReward, setPointsReward] = useState("50");
  const [category, setCategory] = useState("Daily");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Submissions State
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [actionProcessing, setActionProcessing] = useState(false);

  const fetchQuests = useCallback(async () => {
    const { data } = await supabase
      .from("quests")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setQuests(data);
  }, []);

  const fetchSubmissions = useCallback(async () => {
    const { data } = await supabase
      .from("proof_submissions")
      .select(`
        id,
        proof_text,
        proof_image_url,
        status,
        submitted_at,
        reviewed_at,
        rejection_reason,
        student:profiles!student_id(id, display_name, avatar_url),
        quest:quests!quest_id(id, title, points_reward)
      `)
      .order("submitted_at", { ascending: false });
    if (data) setSubmissions(data as any);
  }, []);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchQuests(), fetchSubmissions()]);
    setLoading(false);
  }, [fetchQuests, fetchSubmissions]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
  }, [loadAllData]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Quest Creation Helpers
  const [expiryOption, setExpiryOption] = useState<"none" | "7" | "30" | "90">("none");
  const [maxCompletions, setMaxCompletions] = useState("");
  const [claimType, setClaimType] = useState<"auto" | "staff_grant" | "proof_submission">("auto");

  const openCreateModal = () => {
    setEditingQuest(null);
    setTitle("");
    setDescription("");
    setPointsReward("50");
    setCategory("Daily");
    setExpiryOption("none");
    setMaxCompletions("");
    setClaimType("auto");
    setIsActive(true);
    setModalVisible(true);
  };

  const openEditModal = (quest: QuestRow) => {
    setEditingQuest(quest);
    setTitle(quest.title);
    setDescription(quest.description ?? "");
    setPointsReward(String(quest.points_reward));
    setCategory((quest as any).category ?? "Daily");
    setExpiryOption(quest.expires_at ? "30" : "none");
    setMaxCompletions((quest as any).max_completions_per_user !== null ? String((quest as any).max_completions_per_user) : "");
    setClaimType((quest.claim_type as any) ?? "auto");
    setIsActive(quest.is_active);
    setModalVisible(true);
  };

  const handleSaveQuest = async () => {
    if (!title.trim()) {
      Alert.alert("Missing Title", "Please enter a quest title.");
      return;
    }
    setSubmitting(true);
    try {
      const pts = parseInt(pointsReward, 10) || 50;
      let expiresAt: string | null = null;
      if (expiryOption !== "none") {
        const days = parseInt(expiryOption, 10) || 30;
        const d = new Date();
        d.setDate(d.getDate() + days);
        expiresAt = d.toISOString();
      }
      const maxLimit = maxCompletions.trim() ? parseInt(maxCompletions, 10) : null;

      const { data: { user } } = await supabase.auth.getUser();
      const currentUserId = user?.id ?? profile?.id;

      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        points_reward: pts,
        claim_type: claimType,
        category: category.trim() || "Daily",
        expires_at: expiresAt,
        max_completions_per_user: maxLimit,
        is_active: isActive,
        created_by: currentUserId,
      };

      if (editingQuest) {
        const { error } = await (supabase.from("quests") as any).update(payload).eq("id", editingQuest.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase.from("quests") as any).insert([payload]);
        if (error) throw error;
      }

      await fetchQuests();
      setModalVisible(false);
      Alert.alert("Success ✨", editingQuest ? "Quest updated!" : "New quest created!");
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleArchiveQuest = (quest: QuestRow) => {
    const actionText = quest.is_active ? "Archive" : "Unarchive";
    Alert.alert(
      `${actionText} Quest`,
      `Are you sure you want to ${actionText.toLowerCase()} "${quest.title}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: actionText,
          style: quest.is_active ? "destructive" : "default",
          onPress: async () => {
            await (supabase.from("quests") as any)
              .update({ is_active: !quest.is_active })
              .eq("id", quest.id);
            fetchQuests();
          },
        },
      ]
    );
  };

  // Submission Approval / Rejection Handlers
  const handleApproveSubmission = async (submission: any) => {
    setActionProcessing(true);
    try {
      const { error } = await (supabase.rpc as any)("rpc_approve_submission", {
        p_submission_id: submission.id,
      });

      if (error) {
        // Fallback update if RPC not present
        await (supabase.from("proof_submissions") as any)
          .update({ status: "approved", reviewed_at: new Date().toISOString() })
          .eq("id", submission.id);
      }

      await fetchSubmissions();
      setDetailModalVisible(false);
      Alert.alert("Submission Approved 🎉", `Points granted to ${submission.student?.display_name ?? "Member"}.`);
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setActionProcessing(false);
    }
  };

  const handleRejectSubmission = async (submission: any) => {
    setActionProcessing(true);
    try {
      await (supabase.from("proof_submissions") as any)
        .update({ status: "rejected", reviewed_at: new Date().toISOString() })
        .eq("id", submission.id);

      await fetchSubmissions();
      setDetailModalVisible(false);
      Alert.alert("Submission Rejected", "Status updated to rejected.");
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setActionProcessing(false);
    }
  };

  // Filtered Lists
  const filteredQuests = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return quests;
    return quests.filter((item) => item.title.toLowerCase().includes(q) || ((item as any).category ?? "").toLowerCase().includes(q));
  }, [quests, searchQuery]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return submissions;
    return submissions.filter((sub) => {
      const name = (sub.student?.display_name ?? "").toLowerCase();
      const qTitle = (sub.quest?.title ?? "").toLowerCase();
      return name.includes(q) || qTitle.includes(q);
    });
  }, [submissions, searchQuery]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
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
              Quests ({quests.length})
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
        </View>
      </View>

      {/* Main List Area */}
      {activeTab === "quests" ? (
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
                  placeholder="Search quests by title or category..."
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
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Quests Created</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => openEditModal(item)}
              onLongPress={() => handleToggleArchiveQuest(item)}
              activeOpacity={0.8}
            >
              <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border, opacity: item.is_active ? 1 : 0.6 }]}>
                <View style={styles.cardHeader}>
                  <View style={[styles.iconBox, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                    <Ionicons name="compass-outline" size={22} color={ADMIN_PRIMARY} />
                  </View>
                  <View style={styles.infoCol}>
                    <Text style={[styles.titleText, { color: colors.text }]}>{item.title}</Text>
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

                <View style={styles.metaRow}>
                  <View style={[styles.badge, { backgroundColor: "rgba(59, 130, 246, 0.12)" }]}>
                    <Text style={{ color: "#3B82F6", fontSize: 10, fontWeight: "800" }}>
                      {((item as any).category ?? "DAILY").toUpperCase()}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: item.is_active ? "rgba(16, 185, 129, 0.12)" : "rgba(239, 68, 68, 0.12)" }]}>
                    <Text style={{ color: item.is_active ? "#10B981" : "#EF4444", fontSize: 10, fontWeight: "800" }}>
                      {item.is_active ? "ACTIVE" : "INACTIVE"}
                    </Text>
                  </View>
                  {(item as any).max_completions_per_user !== null && (item as any).max_completions_per_user !== undefined && (
                    <View style={[styles.badge, { backgroundColor: "rgba(139, 92, 246, 0.12)" }]}>
                      <Text style={{ color: "#8B5CF6", fontSize: 10, fontWeight: "800" }}>
                        LIMIT: {(item as any).max_completions_per_user}/user
                      </Text>
                    </View>
                  )}
                  {item.expires_at && (
                    <View style={[styles.badge, { backgroundColor: "rgba(245, 158, 11, 0.12)" }]}>
                      <Text style={{ color: "#F59E0B", fontSize: 10, fontWeight: "800" }}>
                        EXP: {new Date(item.expires_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      ) : (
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
                  placeholder="Search proof submissions..."
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="document-text-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Proof Submissions</Text>
            </View>
          }
          renderItem={({ item }) => {
            const studentObj = Array.isArray(item.student) ? item.student[0] : item.student;
            const questObj = Array.isArray(item.quest) ? item.quest[0] : item.quest;
            const status = item.status || "pending";
            const isApproved = status === "approved";
            const isRejected = status === "rejected";

            return (
              <TouchableOpacity
                onPress={() => {
                  setSelectedSubmission(item);
                  setDetailModalVisible(true);
                }}
                activeOpacity={0.7}
              >
                <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                  <View style={styles.cardHeader}>
                    <View style={[styles.iconBox, { backgroundColor: "#3B82F6" }]}>
                      <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800" }}>
                        {studentObj?.display_name?.[0]?.toUpperCase() ?? "S"}
                      </Text>
                    </View>
                    <View style={styles.infoCol}>
                      <Text style={[styles.titleText, { color: colors.text }]}>
                        {studentObj?.display_name ?? "Member"}
                      </Text>
                      <Text style={[styles.ptsText, { color: colors.textMuted }]}>
                        Quest: {questObj?.title ?? "Quest Submission"}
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
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Quest Creation Drawer */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <TouchableOpacity style={styles.drawerOverlay} activeOpacity={1} onPress={() => setModalVisible(false)}>
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.drawerContent, { backgroundColor: colors.cardBackground, paddingBottom: Math.max(insets.bottom, 16) }]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <ScrollView contentContainerStyle={styles.drawerScrollContent} showsVerticalScrollIndicator={false}>
              <View style={styles.drawerHeader}>
                <Text style={[styles.drawerTitle, { color: colors.text }]}>
                  {editingQuest ? "Edit Quest" : "Create New Quest"}
                </Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Ionicons name="close" size={22} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Quest Title</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="e.g. Complete 5 Code Reviews"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Points Reward</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="50"
                keyboardType="numeric"
                placeholderTextColor={colors.textMuted}
                value={pointsReward}
                onChangeText={setPointsReward}
              />

              {/* Claim Type Selector */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Claim Type</Text>
              <View style={styles.expiryPillRow}>
                {([
                  { value: "auto" as const, label: "Instant Claim" },
                  { value: "staff_grant" as const, label: "Staff Grant" },
                  { value: "proof_submission" as const, label: "Proof Required" },
                ] as const).map(({ value, label }) => {
                  const isSelected = claimType === value;
                  return (
                    <TouchableOpacity
                      key={value}
                      style={[
                        styles.expiryPill,
                        isSelected
                          ? { backgroundColor: ADMIN_PRIMARY }
                          : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
                      ]}
                      onPress={() => setClaimType(value)}
                    >
                      <Text style={[styles.expiryPillText, { color: isSelected ? "#FFFFFF" : colors.text }]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Category</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="e.g. Daily, Weekly, Special"
                placeholderTextColor={colors.textMuted}
                value={category}
                onChangeText={setCategory}
              />

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Description</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text, height: 80, textAlignVertical: "top", paddingTop: 10 }]}
                placeholder="Quest details & guidelines..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Max Completions Per Member (Leave blank for Unlimited)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="e.g. 1"
                keyboardType="numeric"
                placeholderTextColor={colors.textMuted}
                value={maxCompletions}
                onChangeText={setMaxCompletions}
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
                        isSelected
                          ? { backgroundColor: ADMIN_PRIMARY }
                          : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
                      ]}
                      onPress={() => setExpiryOption(opt)}
                    >
                      <Text style={[styles.expiryPillText, { color: isSelected ? "#FFFFFF" : colors.text }]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={[styles.modalActions, { marginTop: 24 }]}>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: colors.inputBackground }]}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: ADMIN_PRIMARY }]}
                  onPress={handleSaveQuest}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Save Quest</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Submission Review Modal */}
      <Modal visible={detailModalVisible} transparent animationType="slide" onRequestClose={() => setDetailModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Review Submission</Text>
            {selectedSubmission && (
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
                <Text style={[styles.inputLabel, { color: colors.textMuted }]}>SUBMITTED BY</Text>
                <Text style={[styles.titleText, { color: colors.text, marginBottom: 12 }]}>
                  {selectedSubmission.student?.display_name ?? "Member"}
                </Text>

                <Text style={[styles.inputLabel, { color: colors.textMuted }]}>QUEST</Text>
                <Text style={[styles.titleText, { color: colors.text, marginBottom: 12 }]}>
                  {selectedSubmission.quest?.title ?? "Quest"} (+{selectedSubmission.quest?.points_reward ?? 50} PTS)
                </Text>

                {selectedSubmission.proof_text ? (
                  <>
                    <Text style={[styles.inputLabel, { color: colors.textMuted }]}>PROOF TEXT</Text>
                    <Text style={[styles.descText, { color: colors.text, marginBottom: 12 }]}>
                      {selectedSubmission.proof_text}
                    </Text>
                  </>
                ) : null}

                {selectedSubmission.proof_image_url ? (
                  <Image source={{ uri: selectedSubmission.proof_image_url }} style={{ width: "100%", height: 180, borderRadius: 14, marginBottom: 12 }} />
                ) : null}
              </ScrollView>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "#EF4444" }]}
                onPress={() => handleRejectSubmission(selectedSubmission)}
                disabled={actionProcessing}
              >
                <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Reject</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: "#10B981" }]}
                onPress={() => handleApproveSubmission(selectedSubmission)}
                disabled={actionProcessing}
              >
                {actionProcessing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Approve & Grant</Text>
                )}
              </TouchableOpacity>
            </View>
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
  mainHeaderTitle: { fontSize: 28, fontWeight: "800", fontFamily: "Inter_800ExtraBold" },
  createHeaderBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  createHeaderBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  tabContainer: { flexDirection: "row", gap: 10 },
  tabPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  tabPillText: { fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  searchBarContainer: { marginBottom: 16 },
  searchBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderWidth: 1.5, gap: 10 },
  searchInput: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium", padding: 0 },
  emptyCard: { padding: 32, borderRadius: 24, borderWidth: 1, alignItems: "center" },
  emptyTitle: { fontSize: 17, fontWeight: "800", marginTop: 12 },
  card: { borderRadius: 20, padding: 16, borderWidth: 1, marginBottom: 12 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBox: { width: 42, height: 42, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  infoCol: { flex: 1 },
  titleText: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  ptsText: { fontSize: 13, fontWeight: "700", marginTop: 2 },
  descText: { fontSize: 13, marginTop: 8 },
  metaRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  drawerOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  drawerContent: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 12, maxHeight: "85%" },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  drawerScrollContent: { paddingHorizontal: 20, paddingBottom: 24 },
  drawerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  drawerTitle: { fontSize: 20, fontWeight: "800" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 20 },
  modalCard: { borderRadius: 24, padding: 20, borderWidth: 1 },
  modalTitle: { fontSize: 20, fontWeight: "800", marginBottom: 16 },
  inputLabel: { fontSize: 12, fontWeight: "700", marginTop: 10, marginBottom: 4 },
  input: { height: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 14 },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 14 },
  switchLabel: { fontSize: 14, fontWeight: "600" },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 20 },
  modalBtn: { flex: 1, height: 46, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  modalBtnText: { fontSize: 14, fontWeight: "700" },
  expiryPillRow: { flexDirection: "row", gap: 8, marginTop: 4, marginBottom: 8 },
  expiryPill: { flex: 1, height: 38, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  expiryPillText: { fontSize: 12, fontWeight: "700" },
});

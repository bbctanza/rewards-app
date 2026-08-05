import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Alert } from "@/utils/alert";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

interface RedemptionItem {
  id: string;
  points_spent: number;
  redeemed_at: string;
  status: "unclaimed" | "claimed" | "fulfilled";
  student: any;
  prize: any;
}

const STAFF_PRIMARY = "#3B82F6";

export default function StaffRedemptionsScreen() {
  const router = useRouter();
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  const [permission, requestPermission] = useCameraPermissions();
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scannedActive, setScannedActive] = useState(true);

  const [redemptions, setRedemptions] = useState<RedemptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRedemption, setSelectedRedemption] =
    useState<RedemptionItem | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);

  // Generate unique validation code from redemption ID
  const generateValidationCode = (id: string): string => {
    return id.replace(/-/g, "").slice(0, 6).toUpperCase();
  };

  const fetchRedemptions = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("redemptions")
        .select(
          `
          id,
          points_spent,
          redeemed_at,
          status,
          student:profiles!student_id(display_name, avatar_url),
          prize:prizes!prize_id(title, image_url)
        `,
        )
        .order("redeemed_at", { ascending: false });

      if (!error && data) {
        setRedemptions(data as any);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const processBarcodeScanned = useCallback(
    (scannedVal: string) => {
      if (!scannedActive) return;
      setScannedActive(false);

      const raw = scannedVal.trim();
      if (!raw) {
        setScannedActive(true);
        return;
      }

      let cleanScanned = raw;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.id) {
          cleanScanned = parsed.id;
        }
      } catch {
        cleanScanned = raw.toUpperCase().replace(/^RWD-/, "");
      }

      // 1. Check if this is a Personal Quest Barcode (QST- prefix)
      if (raw.toUpperCase().startsWith("QST-")) {
        const questIdPrefix = raw.toUpperCase().replace(/^QST-/, "");
        // Fetch active quest matching ID prefix
        (async () => {
          try {
            const { data: questMatches, error: questErr } = await (
              supabase.from("quests") as any
            )
              .select("*")
              .eq("is_active", true);

            if (questErr || !questMatches)
              throw new Error("Quest search failed.");

            const matchedQuest = questMatches.find((q: any) =>
              q.id.toUpperCase().startsWith(questIdPrefix),
            );

            if (!matchedQuest) {
              Alert.alert(
                "Quest Not Found ❌",
                `No active quest matching code "${raw}" was found.`,
              );
              setScannedActive(true);
              return;
            }

            Alert.alert(
              "Personal Quest Barcode Scanned! 🎯",
              `Quest: "${matchedQuest.title}"\nReward: +${matchedQuest.points_reward} PTS\nType: Staff Verification\n\nPlease select the Member to award points:`,
              [
                {
                  text: "Cancel",
                  style: "cancel",
                  onPress: () => setScannedActive(true),
                },
                {
                  text: "Select Member to Award ✨",
                  onPress: () => {
                    setScannerVisible(false);
                    setScannedActive(true);
                    router.push({
                      pathname: "/staff/submissions",
                      params: {
                        tab: "grant",
                        points: String(matchedQuest.points_reward),
                        reason: `Completed quest: "${matchedQuest.title}" (Staff Verification Barcode)`,
                      },
                    });
                  },
                },
              ],
            );
          } catch (e: any) {
            Alert.alert(
              "Scan Error",
              e.message || "Failed to process quest barcode.",
            );
            setScannedActive(true);
          }
        })();
        return;
      }

      // 2. Otherwise check for Prize Redemptions
      const match = redemptions.find((r) => {
        const rawIdClean = r.id.replace(/-/g, "").slice(0, 6).toUpperCase();
        return (
          cleanScanned === r.id ||
          cleanScanned === rawIdClean ||
          r.id.toLowerCase() === raw.toLowerCase()
        );
      });

      if (match) {
        const studentObj = Array.isArray(match.student)
          ? match.student[0]
          : match.student;
        const prizeObj = Array.isArray(match.prize)
          ? match.prize[0]
          : match.prize;
        const studentName = studentObj?.display_name ?? "Member";
        const prizeTitle = prizeObj?.title ?? "Reward Voucher";
        const displayCode = generateValidationCode(match.id);

        if (match.status === "fulfilled") {
          Alert.alert(
            "Already Fulfilled ⚠️",
            `This claim (${displayCode}) for "${prizeTitle}" redeemed by ${studentName} is already marked as fulfilled.`,
            [{ text: "OK", onPress: () => setScannedActive(true) }],
          );
        } else {
          Alert.alert(
            "Valid Redemption Code! 🎉",
            `Member: ${studentName}\nReward: ${prizeTitle}\nCode: ${displayCode}\n\nWould you like to fulfill this claim now?`,
            [
              {
                text: "Cancel",
                style: "cancel",
                onPress: () => setScannedActive(true),
              },
              {
                text: "Mark Fulfilled ✅",
                style: "default",
                onPress: async () => {
                  try {
                    const { data, error } = await (supabase.rpc as any)(
                      "rpc_fulfill_redemption",
                      {
                        p_redemption_id: match.id,
                      },
                    );

                    if (!error && (data as any)?.success) {
                      await fetchRedemptions();
                      setScannerVisible(false);
                      Alert.alert(
                        "Success ✨",
                        `Claim for ${studentName} has been fulfilled!`,
                      );
                    } else {
                      Alert.alert(
                        "Error",
                        (error as any)?.message ||
                          (data as any)?.error ||
                          "Failed to fulfill claim",
                      );
                    }
                  } catch (e: any) {
                    Alert.alert(
                      "Error",
                      e.message ?? "Failed to fulfill claim",
                    );
                  } finally {
                    setScannedActive(true);
                  }
                },
              },
            ],
          );
        }
      } else {
        Alert.alert(
          "Code Not Found ❌",
          `No claim code matching "${raw}" was found.`,
          [{ text: "Try Again", onPress: () => setScannedActive(true) }],
        );
      }
    },
    [redemptions, scannedActive, fetchRedemptions, router],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRedemptions();
    setRefreshing(false);
  }, [fetchRedemptions]);

  useEffect(() => {
    fetchRedemptions();
  }, [fetchRedemptions]);

  const [showHistory, setShowHistory] = useState(false);

  const activeRedemptions = useMemo(
    () => redemptions.filter((r) => r.status !== "fulfilled"),
    [redemptions],
  );
  const fulfilledRedemptions = useMemo(
    () => redemptions.filter((r) => r.status === "fulfilled"),
    [redemptions],
  );

  const displayedRedemptions = useMemo(() => {
    const list = showHistory ? fulfilledRedemptions : activeRedemptions;
    const query = searchQuery.toLowerCase().trim();
    if (!query) return list;
    return list.filter((item: RedemptionItem) => {
      const studentObj = Array.isArray(item.student)
        ? item.student[0]
        : item.student;
      const prizeObj = Array.isArray(item.prize) ? item.prize[0] : item.prize;
      const studentName = studentObj?.display_name?.toLowerCase() ?? "";
      const prizeTitle = prizeObj?.title?.toLowerCase() ?? "";
      return studentName.includes(query) || prizeTitle.includes(query);
    });
  }, [showHistory, activeRedemptions, fulfilledRedemptions, searchQuery]);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {/* Page Title & Top-Right History Navigation */}
      <View style={styles.headerTitleContainer}>
        {showHistory ? (
          <View style={styles.navRow}>
            <TouchableOpacity
              style={[
                styles.backBtn,
                { backgroundColor: colors.inputBackground },
              ]}
              onPress={() => setShowHistory(false)}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={20} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
              Fulfilled History
            </Text>
          </View>
        ) : (
          <>
            <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
              Reward Claims
            </Text>
            <TouchableOpacity
              style={[
                styles.historyHeaderBtn,
                { backgroundColor: colors.inputBackground },
              ]}
              onPress={() => setShowHistory(true)}
              activeOpacity={0.75}
            >
              <Ionicons name="time-outline" size={18} color={colors.text} />
              <Text style={[styles.historyBtnText, { color: colors.text }]}>
                History ({fulfilledRedemptions.length})
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <FlatList
        data={displayedRedemptions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.searchContainer}>
            {/* Search Bar */}
            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="search-outline"
                size={20}
                color={colors.textMuted}
              />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder={
                  showHistory
                    ? "Search fulfilled history..."
                    : "Search member or prize..."
                }
                placeholderTextColor={colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery("")}>
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="gift-outline"
                size={40}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {showHistory ? "No Fulfilled History" : "No Active Claims"}
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                {searchQuery
                  ? `No redemptions matching "${searchQuery}"`
                  : showHistory
                    ? "No fulfilled reward claims recorded yet."
                    : "All claimed rewards have been fulfilled."}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const studentObj = Array.isArray(item.student)
            ? item.student[0]
            : item.student;
          const prizeObj = Array.isArray(item.prize)
            ? item.prize[0]
            : item.prize;

          const dateStr = new Date(item.redeemed_at).toLocaleDateString(
            undefined,
            {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            },
          );

          const isFulfilled = item.status === "fulfilled";
          const badge = isFulfilled
            ? {
                label: "FULFILLED",
                color: "#10B981",
                bg: "rgba(16, 185, 129, 0.12)",
              }
            : {
                label: "UNFULFILLED",
                color: "#EF4444",
                bg: "rgba(239, 68, 68, 0.12)",
              };

          return (
            <TouchableOpacity
              onPress={() => {
                setSelectedRedemption(item);
                setDrawerVisible(true);
              }}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.redemptionCard,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.cardHeader}>
                  {studentObj?.avatar_url ? (
                    <Image
                      source={{ uri: studentObj.avatar_url }}
                      style={styles.studentAvatar}
                    />
                  ) : (
                    <View
                      style={[
                        styles.studentAvatarFallback,
                        { backgroundColor: colors.primary },
                      ]}
                    >
                      <Text style={styles.studentAvatarInitial}>
                        {studentObj?.display_name
                          ? studentObj.display_name[0].toUpperCase()
                          : "S"}
                      </Text>
                    </View>
                  )}

                  <View style={styles.studentInfo}>
                    <Text style={[styles.studentName, { color: colors.text }]}>
                      {studentObj?.display_name ?? "Unknown Member"}
                    </Text>
                    <Text
                      style={[styles.timeText, { color: colors.textMuted }]}
                    >
                      {dateStr}
                    </Text>
                  </View>

                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <View
                      style={[
                        styles.pointsBadge,
                        { backgroundColor: colors.inputBackground },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pointsBadgeText,
                          { color: colors.primary },
                        ]}
                      >
                        {item.points_spent} PTS
                      </Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: badge.bg,
                        paddingHorizontal: 8,
                        paddingVertical: 2,
                        borderRadius: 8,
                      }}
                    >
                      <Text
                        style={{
                          color: badge.color,
                          fontSize: 10,
                          fontWeight: "800",
                        }}
                      >
                        {badge.label}
                      </Text>
                    </View>
                  </View>
                </View>

                <View
                  style={[
                    styles.cardDivider,
                    { backgroundColor: colors.border },
                  ]}
                />

                <View style={styles.prizeDetailsRow}>
                  {prizeObj?.image_url ? (
                    <Image
                      source={{ uri: prizeObj.image_url }}
                      style={styles.prizeRowImage}
                    />
                  ) : (
                    <View
                      style={[
                        styles.prizeRowBadge,
                        { backgroundColor: colors.inputBackground },
                      ]}
                    >
                      <Ionicons
                        name="gift-outline"
                        size={18}
                        color={colors.primary}
                      />
                    </View>
                  )}
                  <Text
                    style={[styles.prizeTitle, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {prizeObj?.title ?? "Prize Voucher"}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Floating Barcode Scanner Button */}
      <TouchableOpacity
        style={[styles.floatingCameraBtn, { backgroundColor: STAFF_PRIMARY }]}
        onPress={() => setScannerVisible(true)}
      >
        <Ionicons name="barcode-outline" size={24} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Details Drawer Modal */}
      <Modal
        visible={drawerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDrawerVisible(false)}
      >
        <TouchableOpacity
          style={styles.drawerOverlay}
          activeOpacity={1}
          onPress={() => setDrawerVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.drawerContent,
              {
                backgroundColor: colors.cardBackground,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            <View
              style={[styles.sheetHandle, { backgroundColor: colors.border }]}
            />

            {selectedRedemption && (
              <ScrollView
                contentContainerStyle={styles.drawerScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {/* Header */}
                <View
                  style={[
                    styles.drawerHeader,
                    { borderBottomColor: colors.border },
                  ]}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <Text style={[styles.drawerTitle, { color: colors.text }]}>
                      Claim Details
                    </Text>
                    {(() => {
                      const st = selectedRedemption.status || "claimed";
                      const badge =
                        st === "fulfilled"
                          ? {
                              label: "FULFILLED",
                              color: "#10B981",
                              bg: "rgba(16, 185, 129, 0.12)",
                            }
                          : st === "unclaimed"
                            ? {
                                label: "UNCLAIMED",
                                color: "#EF4444",
                                bg: "rgba(239, 68, 68, 0.12)",
                              }
                            : {
                                label: "CLAIMED",
                                color: "#3B82F6",
                                bg: "rgba(59, 130, 246, 0.12)",
                              };
                      return (
                        <View
                          style={{
                            backgroundColor: badge.bg,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 10,
                          }}
                        >
                          <Text
                            style={{
                              color: badge.color,
                              fontSize: 10,
                              fontWeight: "800",
                            }}
                          >
                            {badge.label}
                          </Text>
                        </View>
                      );
                    })()}
                  </View>

                  <TouchableOpacity onPress={() => setDrawerVisible(false)}>
                    <Ionicons name="close" size={22} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {/* Member Info */}
                <View style={styles.section}>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textMuted }]}
                  >
                    MEMBER
                  </Text>
                  {(() => {
                    const studentObj = Array.isArray(selectedRedemption.student)
                      ? selectedRedemption.student[0]
                      : selectedRedemption.student;
                    return (
                      <View style={styles.detailRow}>
                        <View style={styles.iconBox}>
                          {studentObj?.avatar_url ? (
                            <Image
                              source={{ uri: studentObj.avatar_url }}
                              style={styles.iconBoxImage}
                            />
                          ) : (
                            <View
                              style={[
                                styles.iconBoxFallback,
                                { backgroundColor: STAFF_PRIMARY },
                              ]}
                            >
                              <Text style={styles.iconBoxInitial}>
                                {studentObj?.display_name?.[0]?.toUpperCase() ??
                                  "M"}
                              </Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.detailTextCol}>
                          <Text
                            style={[styles.detailTitle, { color: colors.text }]}
                          >
                            {studentObj?.display_name ?? "Unknown Member"}
                          </Text>
                          <Text
                            style={[
                              styles.detailSub,
                              { color: colors.textMuted },
                            ]}
                          >
                            Registered Member
                          </Text>
                        </View>
                      </View>
                    );
                  })()}
                </View>

                {/* Reward Info */}
                <View style={styles.section}>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textMuted }]}
                  >
                    REWARD
                  </Text>
                  {(() => {
                    const prizeObj = Array.isArray(selectedRedemption.prize)
                      ? selectedRedemption.prize[0]
                      : selectedRedemption.prize;
                    return (
                      <View style={styles.detailRow}>
                        <View style={styles.iconBox}>
                          {prizeObj?.image_url ? (
                            <Image
                              source={{ uri: prizeObj.image_url }}
                              style={styles.iconBoxImage}
                            />
                          ) : (
                            <View
                              style={[
                                styles.iconBoxFallback,
                                { backgroundColor: "rgba(59, 130, 246, 0.12)" },
                              ]}
                            >
                              <Ionicons
                                name="gift-outline"
                                size={20}
                                color={STAFF_PRIMARY}
                              />
                            </View>
                          )}
                        </View>
                        <View style={styles.detailTextCol}>
                          <Text
                            style={[styles.detailTitle, { color: colors.text }]}
                          >
                            {prizeObj?.title ?? "Reward Voucher"}
                          </Text>
                          <Text
                            style={[
                              styles.detailSub,
                              { color: colors.textMuted },
                            ]}
                          >
                            {selectedRedemption.points_spent} points spent
                          </Text>
                        </View>
                      </View>
                    );
                  })()}
                </View>

                {/* Date Claimed */}
                <View style={styles.section}>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textMuted }]}
                  >
                    DATE CLAIMED
                  </Text>
                  <View style={styles.detailRow}>
                    <View
                      style={[
                        styles.iconBoxFallback,
                        { backgroundColor: "rgba(59, 130, 246, 0.12)" },
                      ]}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={20}
                        color={STAFF_PRIMARY}
                      />
                    </View>
                    <View style={styles.detailTextCol}>
                      <Text
                        style={[styles.detailTitle, { color: colors.text }]}
                      >
                        {new Date(
                          selectedRedemption.redeemed_at,
                        ).toLocaleDateString(undefined, {
                          weekday: "long",
                          month: "short",
                          day: "numeric",
                        })}
                      </Text>
                      <Text
                        style={[styles.detailSub, { color: colors.textMuted }]}
                      >
                        {new Date(
                          selectedRedemption.redeemed_at,
                        ).toLocaleTimeString(undefined, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Code Section */}
                <View style={styles.section}>
                  <Text
                    style={[styles.sectionTitle, { color: colors.textMuted }]}
                  >
                    VERIFICATION CODE
                  </Text>
                  <View style={styles.detailRow}>
                    <View
                      style={[
                        styles.iconBoxFallback,
                        { backgroundColor: "rgba(59, 130, 246, 0.12)" },
                      ]}
                    >
                      <Ionicons
                        name="ticket-outline"
                        size={20}
                        color={STAFF_PRIMARY}
                      />
                    </View>
                    <View style={styles.detailTextCol}>
                      <Text style={[styles.codeTitle, { color: colors.text }]}>
                        {generateValidationCode(selectedRedemption.id)}
                      </Text>
                      <Text
                        style={[styles.detailSub, { color: colors.textMuted }]}
                      >
                        Unique Claim Code
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.actionButtonsContainer}>
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { backgroundColor: STAFF_PRIMARY },
                    ]}
                    onPress={() => {
                      setDrawerVisible(false);
                      setScannerVisible(true);
                    }}
                  >
                    <Ionicons
                      name="barcode-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.actionBtnText}>Scan Barcode</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      {
                        backgroundColor:
                          selectedRedemption.status === "fulfilled"
                            ? colors.border
                            : "#10B981",
                      },
                    ]}
                    disabled={selectedRedemption.status === "fulfilled"}
                    onPress={async () => {
                      try {
                        const { data, error } = await (supabase.rpc as any)(
                          "rpc_fulfill_redemption",
                          {
                            p_redemption_id: selectedRedemption.id,
                          },
                        );

                        if (!error && (data as any)?.success) {
                          setSelectedRedemption({
                            ...selectedRedemption,
                            status: "fulfilled",
                          });
                          await fetchRedemptions();
                          Alert.alert(
                            "Success ✨",
                            "Redemption marked as fulfilled!",
                          );
                        } else {
                          Alert.alert(
                            "Error",
                            (error as any)?.message ||
                              (data as any)?.error ||
                              "Failed to fulfill redemption",
                          );
                        }
                      } catch (e: any) {
                        Alert.alert(
                          "Error",
                          e.message || "Failed to fulfill redemption",
                        );
                      }
                    }}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.actionBtnText}>
                      {selectedRedemption.status === "fulfilled"
                        ? "Fulfilled"
                        : "Mark Fulfilled"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Barcode Scanner Modal */}
      <Modal
        visible={scannerVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setScannerVisible(false)}
      >
        <SafeAreaView
          style={[styles.scannerModalScreen, { backgroundColor: "#0F172A" }]}
        >
          {/* Header */}
          <View style={styles.scannerHeaderRow}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Ionicons name="barcode-outline" size={24} color="#3B82F6" />
              <Text style={styles.scannerHeaderTitle}>
                Scan Redemption Barcode
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setScannerVisible(false)}
              style={styles.scannerCloseBtn}
            >
              <Ionicons name="close" size={22} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* Camera View / Permission Fallback */}
          <View style={styles.cameraBoxContainer}>
            {permission?.granted ? (
              <>
                <CameraView
                  style={StyleSheet.absoluteFill}
                  barcodeScannerSettings={{
                    barcodeTypes: [
                      "qr",
                      "code128",
                      "code39",
                      "ean13",
                      "ean8",
                      "pdf417",
                    ],
                  }}
                  onBarcodeScanned={(result) => {
                    if (result?.data) {
                      processBarcodeScanned(result.data);
                    }
                  }}
                />
                {/* Viewfinder Target Frame */}
                <View style={styles.viewfinderOverlay}>
                  <View style={styles.viewfinderFrame}>
                    <View style={[styles.viewfinderCorner, styles.cornerTL]} />
                    <View style={[styles.viewfinderCorner, styles.cornerTR]} />
                    <View style={[styles.viewfinderCorner, styles.cornerBL]} />
                    <View style={[styles.viewfinderCorner, styles.cornerBR]} />
                    <View style={styles.laserScanLine} />
                  </View>
                  <Text style={styles.viewfinderHint}>
                    Align barcode within frame to scan
                  </Text>
                </View>
              </>
            ) : (
              <View style={styles.permContainer}>
                <Ionicons name="camera-outline" size={48} color="#3B82F6" />
                <Text style={styles.permTitle}>Camera Access Required</Text>
                <Text style={styles.permSub}>
                  Grant camera access to scan redemption barcodes automatically.
                </Text>
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: STAFF_PRIMARY,
                      marginTop: 16,
                      paddingHorizontal: 24,
                    },
                  ]}
                  onPress={requestPermission}
                >
                  <Ionicons name="camera-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.actionBtnText}>Grant Camera Access</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </SafeAreaView>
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
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: "center",
    alignItems: "center",
  },
  historyHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  historyBtnText: {
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 0,
    paddingBottom: 100,
  },
  searchContainer: {
    marginBottom: 16,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    padding: 0,
  },
  loaderContainer: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyCard: {
    padding: 32,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginTop: 12,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
  },
  redemptionCard: {
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  studentAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  studentAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
  },
  studentAvatarInitial: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    fontFamily: "Inter_700Bold",
  },
  studentInfo: {
    flex: 1,
  },
  studentName: {
    fontSize: 16,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  timeText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  pointsBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  pointsBadgeText: {
    fontSize: 13,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
  },
  cardDivider: {
    height: 1,
    marginVertical: 12,
    opacity: 0.5,
  },
  prizeDetailsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  prizeRowImage: {
    width: 36,
    height: 36,
    borderRadius: 12,
  },
  prizeRowBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  prizeTitle: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    flex: 1,
  },

  /* Floating Camera Button */
  floatingCameraBtn: {
    position: "absolute",
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: STAFF_PRIMARY,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },

  /* Drawer Styles */
  drawerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  drawerContent: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 12,
    maxHeight: "85%",
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 12,
  },
  drawerScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 0,
    paddingBottom: 16,
  },
  drawerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 12,
    marginBottom: 14,
    borderBottomWidth: 1,
  },
  drawerTitle: {
    fontSize: 20,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  section: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    overflow: "hidden",
  },
  iconBoxImage: {
    width: 42,
    height: 42,
    borderRadius: 14,
  },
  iconBoxFallback: {
    width: 42,
    height: 42,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  iconBoxInitial: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    fontFamily: "Inter_800ExtraBold",
  },
  detailTextCol: {
    flex: 1,
  },
  detailTitle: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  codeTitle: {
    fontSize: 17,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: 1.5,
  },
  detailSub: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  actionButtonsContainer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    height: 46,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  actionBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
  },
  scannerModalScreen: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  scannerHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  scannerHeaderTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    fontFamily: "Inter_800ExtraBold",
  },
  scannerCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  cameraBoxContainer: {
    flex: 1,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#1E293B",
    justifyContent: "center",
    alignItems: "center",
  },
  viewfinderOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    alignItems: "center",
  },
  viewfinderFrame: {
    width: 240,
    height: 240,
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  viewfinderCorner: {
    position: "absolute",
    width: 24,
    height: 24,
    borderColor: "#3B82F6",
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 8,
  },
  laserScanLine: {
    width: "90%",
    height: 2,
    backgroundColor: "#EF4444",
    shadowColor: "#EF4444",
    shadowRadius: 6,
    shadowOpacity: 0.9,
  },
  viewfinderHint: {
    color: "#94A3B8",
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginTop: 20,
  },
  permContainer: {
    padding: 24,
    alignItems: "center",
  },
  permTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    marginTop: 12,
    fontFamily: "Inter_700Bold",
  },
  permSub: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    marginTop: 6,
    fontFamily: "Inter_500Medium",
  },
  manualEntryContainer: {
    paddingVertical: 20,
  },
  manualEntryLabel: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    marginBottom: 8,
    fontFamily: "Inter_700Bold",
  },
  manualInputRow: {
    flexDirection: "row",
    gap: 10,
  },
  manualInput: {
    flex: 1,
    height: 48,
    backgroundColor: "#1E293B",
    borderRadius: 14,
    paddingHorizontal: 16,
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  manualSubmitBtn: {
    height: 48,
    paddingHorizontal: 20,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
});

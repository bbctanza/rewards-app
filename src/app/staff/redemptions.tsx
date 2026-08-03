import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";

interface RedemptionItem {
  id: string;
  points_spent: number;
  redeemed_at: string;
  student: any;
  prize: any;
}

const STAFF_PRIMARY = "#3B82F6";

export default function StaffRedemptionsScreen() {
  const colors = useTheme();

  const [redemptions, setRedemptions] = useState<RedemptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRedemption, setSelectedRedemption] =
    useState<RedemptionItem | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);

  // Generate unique validation code from redemption ID
  const generateValidationCode = (id: string): string => {
    const cleanId = id.replace(/-/g, "").slice(0, 6).toUpperCase();
    return `RWD-${cleanId}`;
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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRedemptions();
    setRefreshing(false);
  }, [fetchRedemptions]);

  useEffect(() => {
    fetchRedemptions();
  }, [fetchRedemptions]);

  const filteredRedemptions = redemptions.filter((item) => {
    const query = searchQuery.toLowerCase().trim();
    if (!query) return true;
    const studentObj = Array.isArray(item.student)
      ? item.student[0]
      : item.student;
    const prizeObj = Array.isArray(item.prize) ? item.prize[0] : item.prize;
    const studentName = studentObj?.display_name?.toLowerCase() ?? "";
    const prizeTitle = prizeObj?.title?.toLowerCase() ?? "";
    return studentName.includes(query) || prizeTitle.includes(query);
  });

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {/* Page Title */}
      <View style={styles.headerTitleContainer}>
        <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
          Reward Claims
        </Text>
      </View>

      <FlatList
        data={filteredRedemptions}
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
                placeholder="Search member or prize..."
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
                No Redemptions Found
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                {searchQuery
                  ? `No redemptions matching "${searchQuery}"`
                  : "No member has claimed a prize yet."}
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

      {/* Floating QR Camera Button */}
      <TouchableOpacity
        style={[styles.floatingCameraBtn, { backgroundColor: STAFF_PRIMARY }]}
        onPress={() => {
          alert("QR Camera Scanner - Coming Soon");
        }}
      >
        <Ionicons name="camera" size={24} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Details Drawer Modal */}
      <Modal
        visible={drawerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDrawerVisible(false)}
      >
        <View style={styles.drawerOverlay}>
          <View
            style={[
              styles.drawerContent,
              { backgroundColor: colors.background },
            ]}
          >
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
                  <Text style={[styles.drawerTitle, { color: colors.text }]}>
                    Claim Details
                  </Text>
                  <TouchableOpacity onPress={() => setDrawerVisible(false)}>
                    <Ionicons name="close" size={24} color={colors.text} />
                  </TouchableOpacity>
                </View>

                {/* Member Info */}
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Member
                  </Text>
                  <View
                    style={[
                      styles.memberCard,
                      {
                        backgroundColor: colors.cardBackground,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {(() => {
                      const studentObj = Array.isArray(
                        selectedRedemption.student,
                      )
                        ? selectedRedemption.student[0]
                        : selectedRedemption.student;
                      return (
                        <View style={styles.memberCardContent}>
                          {studentObj?.avatar_url ? (
                            <Image
                              source={{ uri: studentObj.avatar_url }}
                              style={styles.memberAvatar}
                            />
                          ) : (
                            <View
                              style={[
                                styles.memberAvatarFallback,
                                { backgroundColor: STAFF_PRIMARY },
                              ]}
                            >
                              <Text style={styles.memberAvatarText}>
                                {studentObj?.display_name?.[0].toUpperCase()}
                              </Text>
                            </View>
                          )}
                          <Text
                            style={[styles.memberName, { color: colors.text }]}
                          >
                            {studentObj?.display_name ?? "Unknown Member"}
                          </Text>
                        </View>
                      );
                    })()}
                  </View>
                </View>

                {/* Reward Info */}
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Reward
                  </Text>
                  <View
                    style={[
                      styles.infoRow,
                      {
                        backgroundColor: colors.cardBackground,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    {(() => {
                      const prizeObj = Array.isArray(selectedRedemption.prize)
                        ? selectedRedemption.prize[0]
                        : selectedRedemption.prize;
                      return (
                        <View style={styles.prizeContent}>
                          {prizeObj?.image_url ? (
                            <Image
                              source={{ uri: prizeObj.image_url }}
                              style={styles.prizeImage}
                            />
                          ) : (
                            <View
                              style={[
                                styles.prizeBadge,
                                { backgroundColor: colors.inputBackground },
                              ]}
                            >
                              <Ionicons
                                name="gift-outline"
                                size={20}
                                color={STAFF_PRIMARY}
                              />
                            </View>
                          )}
                          <View style={styles.prizeInfo}>
                            <Text
                              style={[styles.prizeName, { color: colors.text }]}
                            >
                              {prizeObj?.title ?? "Reward Voucher"}
                            </Text>
                            <Text
                              style={[
                                styles.prizePoints,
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
                </View>

                {/* Date Claimed */}
                <View style={styles.section}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Date Claimed
                  </Text>
                  <View
                    style={[
                      styles.infoRow,
                      {
                        backgroundColor: colors.cardBackground,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons name="calendar" size={20} color={STAFF_PRIMARY} />
                    <Text style={[styles.dateText, { color: colors.text }]}>
                      {new Date(
                        selectedRedemption.redeemed_at,
                      ).toLocaleDateString(undefined, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Text>
                  </View>
                </View>

                {/* Code Section - Simple Display */}
                <View style={styles.codeSection}>
                  <Text style={[styles.infoLabel, { color: colors.textMuted }]}>
                    Code
                  </Text>
                  <Text style={[styles.codeValue, { color: colors.text }]}>
                    {generateValidationCode(selectedRedemption.id)}
                  </Text>
                </View>

                {/* Action Buttons */}
                <View style={styles.actionButtonsContainer}>
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      { backgroundColor: STAFF_PRIMARY },
                    ]}
                    onPress={() => {
                      alert("Barcode Scanner - Coming Soon");
                    }}
                  >
                    <Ionicons name="camera" size={18} color="#FFFFFF" />
                    <Text style={styles.actionBtnText}>Scan Barcode</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: "#10B981" }]}
                    onPress={() => {
                      alert("Marked as fulfilled!");
                      setDrawerVisible(false);
                    }}
                  >
                    <Ionicons
                      name="checkmark-circle"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.actionBtnText}>Mark Fulfilled</Text>
                  </TouchableOpacity>
                </View>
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
  headerTitleContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    marginBottom: 16,
  },
  mainHeaderTitle: {
    fontSize: 34,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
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
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  drawerContent: {
    marginTop: 60,
    flex: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 20,
  },
  drawerScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },
  drawerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 0,
    paddingBottom: 16,
    marginBottom: 20,
    borderBottomWidth: 1,
  },
  drawerTitle: {
    fontSize: 22,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  memberCard: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    alignItems: "center",
  },
  memberCardContent: {
    alignItems: "center",
    gap: 10,
  },
  memberAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  memberAvatarFallback: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
  },
  memberAvatarText: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFFFFF",
    fontFamily: "Inter_800ExtraBold",
  },
  memberName: {
    fontSize: 16,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    gap: 12,
  },
  prizeContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  prizeImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  prizeBadge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  prizeInfo: {
    flex: 1,
  },
  prizeName: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  prizePoints: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginTop: 4,
  },
  dateText: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  infoRowPair: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
  },
  infoItem: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  codeSection: {
    marginTop: 12,
    marginBottom: 32,
  },
  codeValue: {
    fontSize: 24,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: 2,
  },
  infoValue: {
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: 1,
  },
  barcodeContainer: {
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    alignItems: "center",
    marginBottom: 16,
  },
  barcodeWrapper: {
    padding: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 12,
    alignItems: "center",
  },
  barcodeInstructions: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
  },
  codeContainer: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  codeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  codeLabel: {
    fontSize: 12,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  uniqueCode: {
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: 2,
    textAlign: "center",
  },
  actionButtonsContainer: {
    flexDirection: "row",
    gap: 12,
    marginTop: 28,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    height: 54,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  actionBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
  },
});

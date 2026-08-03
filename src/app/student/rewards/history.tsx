import { Barcode } from "@/components/ui/barcode";
import { BottomSheetDrawer } from "@/components/ui/bottom-sheet-drawer";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Image,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type PrizeRow = Database["public"]["Tables"]["prizes"]["Row"];
type RedemptionRow = Database["public"]["Tables"]["redemptions"]["Row"];

export default function RedeemedHistoryScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { showSuccess } = useToast();
  const colors = useTheme();

  const [prizesMap, setPrizesMap] = useState<Record<string, PrizeRow>>({});
  const [redemptions, setRedemptions] = useState<RedemptionRow[]>([]);
  const [selectedRedemption, setSelectedRedemption] =
    useState<RedemptionRow | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchRedemptionHistory = useCallback(async () => {
    if (!profile?.id) return;
    try {
      // 1. Fetch all prizes map
      const { data: prizeData } = await (supabase as any)
        .from("prizes")
        .select("*");
      if (prizeData) {
        const pMap: Record<string, PrizeRow> = {};
        (prizeData as PrizeRow[]).forEach((p) => {
          pMap[p.id] = p;
        });
        setPrizesMap(pMap);
      }

      // 2. Fetch student redemptions
      const { data: redData } = await supabase
        .from("redemptions")
        .select("*")
        .eq("student_id", profile.id)
        .order("redeemed_at", { ascending: false });

      if (redData) {
        setRedemptions(redData);
      }
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchRedemptionHistory();
    setRefreshing(false);
  }, [fetchRedemptionHistory]);

  useEffect(() => {
    fetchRedemptionHistory();
  }, [fetchRedemptionHistory]);

  const filteredItems = useMemo(() => {
    return redemptions.filter((red) => {
      const prize = prizesMap[red.prize_id];
      if (!prize) return false;

      return (
        !searchQuery.trim() ||
        prize.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (prize.description &&
          prize.description.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    });
  }, [redemptions, prizesMap, searchQuery]);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <FlatList
        data={filteredItems}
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
          <View style={styles.headerBlock}>
            {/* Navigation Header */}
            <View style={styles.navRow}>
              <TouchableOpacity
                style={[
                  styles.backBtn,
                  { backgroundColor: colors.inputBackground },
                ]}
                onPress={() => router.back()}
                activeOpacity={0.8}
              >
                <Ionicons name="arrow-back" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
                Redeemed Rewards
              </Text>
            </View>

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
                placeholder="Search redeemed rewards..."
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
                size={44}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No redeemed rewards yet
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                {searchQuery
                  ? `No matches for "${searchQuery}"`
                  : "Earn points by completing quests to claim gift cards, vouchers, and rewards here!"}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const prize = prizesMap[item.prize_id];
          if (!prize) return null;

          return (
            <TouchableOpacity
              style={[
                styles.prizeGroupCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setSelectedRedemption(item)}
              activeOpacity={0.85}
            >
              {/* Left Column: Brand Logo Container */}
              <View
                style={[
                  styles.leftLogoColumn,
                  { borderRightColor: colors.border },
                ]}
              >
                {prize.image_url ? (
                  <Image
                    source={{ uri: prize.image_url }}
                    style={styles.prizeLogoImage}
                  />
                ) : (
                  <View
                    style={[
                      styles.prizeLogoFallback,
                      { backgroundColor: colors.inputBackground },
                    ]}
                  >
                    <Ionicons name="gift" size={26} color={colors.text} />
                  </View>
                )}
              </View>

              {/* Right Column */}
              <View style={styles.rightInfoColumn}>
                <View style={styles.titleBadgeHeader}>
                  <Text
                    style={[styles.prizeTitle, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {prize.title}
                  </Text>

                  <View
                    style={[
                      styles.timerBadge,
                      { backgroundColor: "rgba(16, 185, 129, 0.15)" },
                    ]}
                  >
                    <Text style={[styles.timerBadgeText, { color: "#10B981" }]}>
                      Claimed
                    </Text>
                  </View>
                </View>

                <View style={styles.bottomPointsRow}>
                  <View style={styles.ptsPill}>
                    <Ionicons name="sparkles" size={12} color="#F59E0B" />
                    <Text style={styles.ptsPillText}>
                      {item.points_spent} Points
                    </Text>
                  </View>

                  <Text
                    style={[styles.completedDate, { color: colors.textMuted }]}
                  >
                    {item.redeemed_at
                      ? new Date(item.redeemed_at).toLocaleDateString()
                      : ""}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Redeemed Reward Voucher BottomSheetDrawer */}
      <BottomSheetDrawer
        visible={!!selectedRedemption}
        onClose={() => setSelectedRedemption(null)}
      >
        {selectedRedemption && prizesMap[selectedRedemption.prize_id]
          ? (() => {
              const prize = prizesMap[selectedRedemption.prize_id];

              return (
                <>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: "600",
                        color: colors.textMuted,
                      }}
                    >
                      Voucher
                    </Text>
                    <TouchableOpacity
                      style={styles.backBtn}
                      onPress={() => setSelectedRedemption(null)}
                    >
                      <Ionicons
                        name="close"
                        size={20}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  </View>

                  <Text
                    style={{
                      fontSize: 22,
                      fontWeight: "800",
                      color: colors.text,
                      marginBottom: 6,
                      letterSpacing: -0.3,
                    }}
                  >
                    {prize.title}
                  </Text>

                  {prize.description ? (
                    <Text
                      style={{
                        fontSize: 14,
                        color: colors.textSecondary,
                        marginBottom: 12,
                        lineHeight: 20,
                      }}
                    >
                      {prize.description}
                    </Text>
                  ) : null}

                  {/* Status & Points Pill */}
                  <View
                    style={{ flexDirection: "row", marginBottom: 18, gap: 8 }}
                  >
                    <View
                      style={{
                        backgroundColor: "rgba(16, 185, 129, 0.15)",
                        paddingHorizontal: 12,
                        paddingVertical: 5,
                        borderRadius: 14,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: "#10B981",
                        }}
                      >
                        Status: Claimed
                      </Text>
                    </View>

                    <View
                      style={{
                        backgroundColor: colors.inputBackground,
                        paddingHorizontal: 12,
                        paddingVertical: 5,
                        borderRadius: 14,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "600",
                          color: colors.textMuted,
                        }}
                      >
                        {selectedRedemption.points_spent} Points Spent
                      </Text>
                    </View>
                  </View>

                  {/* Voucher Code Section */}
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "700",
                      color: colors.text,
                      marginBottom: 20,
                      marginTop: 24,
                    }}
                  >
                    Voucher Code
                  </Text>

                  {/* 6 Alphanumeric Code Display Card matching reference image */}
                  {(() => {
                    const code = (selectedRedemption.id || "A1B2C3")
                      .replace(/-/g, "")
                      .slice(0, 6)
                      .toUpperCase();
                    const handleCopy = () => {
                      if (
                        typeof navigator !== "undefined" &&
                        navigator.clipboard
                      ) {
                        navigator.clipboard.writeText(code);
                      }
                      setCopiedCode(true);
                      showSuccess(
                        "Code Copied!",
                        `Voucher code ${code} copied to clipboard`,
                      );
                      setTimeout(() => setCopiedCode(false), 2500);
                    };

                    return (
                      <View style={{ marginBottom: 24, gap: 16 }}>
                        {/* Barcode Display */}
                        <View
                          style={{
                            alignItems: "center",
                            paddingVertical: 20,
                            paddingHorizontal: 16,
                            backgroundColor: colors.inputBackground,
                            borderRadius: 20,
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}
                        >
                          <Barcode
                            value={code}
                            format="CODE128"
                            width={2}
                            height={50}
                          />
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "600",
                              color: colors.textMuted,
                              marginTop: 8,
                            }}
                          >
                            {code}
                          </Text>
                        </View>

                        {/* Code Copy Card */}
                        <TouchableOpacity
                          style={{
                            alignItems: "center",
                            justifyContent: "center",
                            paddingVertical: 24,
                            paddingHorizontal: 16,
                            backgroundColor: colors.inputBackground,
                            borderRadius: 20,
                            borderWidth: 1,
                            borderColor: colors.border,
                            width: "100%",
                          }}
                          onPress={handleCopy}
                          activeOpacity={0.75}
                        >
                          <Text
                            style={{
                              fontSize: 36,
                              fontWeight: "700",
                              color: colors.text,
                              letterSpacing: 6,
                              marginBottom: 8,
                              fontFamily: "Inter_700Bold",
                            }}
                          >
                            {code}
                          </Text>

                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <Ionicons
                              name={
                                copiedCode ? "checkmark-circle" : "copy-outline"
                              }
                              size={16}
                              color={copiedCode ? "#10B981" : colors.textMuted}
                            />
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: "500",
                                color: copiedCode
                                  ? "#10B981"
                                  : colors.textMuted,
                              }}
                            >
                              {copiedCode ? "Copied!" : "Tap to copy"}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      </View>
                    );
                  })()}

                  <TouchableOpacity
                    style={{
                      backgroundColor: colors.inputBackground,
                      paddingVertical: 14,
                      borderRadius: 16,
                      alignItems: "center",
                      marginTop: 28,
                    }}
                    onPress={() => setSelectedRedemption(null)}
                    activeOpacity={0.85}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: "700",
                        color: colors.text,
                      }}
                    >
                      Close
                    </Text>
                  </TouchableOpacity>
                </>
              );
            })()
          : null}
      </BottomSheetDrawer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerBlock: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  mainHeaderTitle: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    padding: 0,
  },
  loaderContainer: {
    paddingVertical: 40,
    alignItems: "center",
  },
  listContent: {
    paddingBottom: 40,
  },
  emptyCard: {
    marginHorizontal: 20,
    padding: 32,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    marginTop: 12,
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    textAlign: "center",
  },
  prizeGroupCard: {
    flexDirection: "row",
    marginHorizontal: 20,
    borderRadius: 24,
    borderWidth: 1,
    marginBottom: 14,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  leftLogoColumn: {
    width: 90,
    justifyContent: "center",
    alignItems: "center",
    borderRightWidth: 1,
    paddingVertical: 16,
  },
  prizeLogoImage: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  prizeLogoFallback: {
    width: 54,
    height: 54,
    borderRadius: 27,
    justifyContent: "center",
    alignItems: "center",
  },
  rightInfoColumn: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    justifyContent: "space-between",
  },
  titleBadgeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  prizeTitle: {
    fontSize: 16,
    fontWeight: "700",
    flex: 1,
    marginRight: 6,
  },
  timerBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timerBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  bottomPointsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 6,
  },
  ptsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  ptsPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#F59E0B",
  },
  completedDate: {
    fontSize: 12,
    fontWeight: "500",
  },
});

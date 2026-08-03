import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useState } from "react";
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

interface RedemptionItem {
  id: string;
  points_spent: number;
  redeemed_at: string;
  student: any;
  prize: any;
}

export default function AdminRedemptionsScreen() {
  const colors = useTheme();

  const [redemptions, setRedemptions] = useState<RedemptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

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
      <View style={styles.pageTitleContainer}>
        <Text style={[styles.pageTitle, { color: colors.text }]}>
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
                placeholder="Search member or prize title..."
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
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            },
          );

          return (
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
                {/* Member Avatar */}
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
                  <Text style={[styles.timeText, { color: colors.textMuted }]}>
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
                    style={[styles.pointsBadgeText, { color: colors.primary }]}
                  >
                    {item.points_spent} PTS
                  </Text>
                </View>
              </View>

              <View
                style={[styles.cardDivider, { backgroundColor: colors.border }]}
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
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  pageTitleContainer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  pageTitle: {
    fontSize: 34,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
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
});

import { backOrReplace } from '@/utils/back-navigation';
import { BottomSheetDrawer } from "@/components/ui/bottom-sheet-drawer";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type AuditLogRow = Database["public"]["Tables"]["audit_logs"]["Row"];

const STAFF_PRIMARY = "#3B82F6";

export default function StaffGrantHistoryScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();

  const [history, setHistory] = useState<AuditLogRow[]>([]);
  const [selectedItem, setSelectedItem] = useState<AuditLogRow | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!profile?.id) return;
    try {
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .eq("actor_id", profile.id)
        .order("created_at", { ascending: false });
      if (!error && data) setHistory(data);
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchHistory();
    setRefreshing(false);
  }, [fetchHistory]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const filteredHistory = useMemo(() => {
    if (!searchQuery.trim()) return history;
    const q = searchQuery.toLowerCase();
    return history.filter(
      (item) =>
        (item.reason && item.reason.toLowerCase().includes(q)) ||
        item.action.toLowerCase().includes(q),
    );
  }, [history, searchQuery]);

  // Summary stats
  const totalGranted = useMemo(
    () =>
      history
        .filter((i) => i.points_delta > 0)
        .reduce((sum, i) => sum + i.points_delta, 0),
    [history],
  );
  const totalActions = history.length;

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <FlatList
        data={filteredHistory}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={STAFF_PRIMARY}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.navRow}>
              <TouchableOpacity
                style={[
                  styles.backBtn,
                  { backgroundColor: colors.inputBackground },
                ]}
                accessibilityRole="button" accessibilityLabel="Back"
                onPress={() => backOrReplace(router, '/staff/profile')}
                activeOpacity={0.8}
              >
                <Ionicons name="arrow-back" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
                Grant History
              </Text>
            </View>

            {/* Summary Stats Row */}
            <View style={styles.statsRow}>
              <View
                style={[
                  styles.statCard,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons name="flash" size={20} color={STAFF_PRIMARY} />
                <Text style={[styles.statNumber, { color: colors.text }]}>
                  {totalGranted.toLocaleString()}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Pts Granted
                </Text>
              </View>
              <View
                style={[
                  styles.statCard,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons name="list" size={20} color={STAFF_PRIMARY} />
                <Text style={[styles.statNumber, { color: colors.text }]}>
                  {totalActions}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                  Total Actions
                </Text>
              </View>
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
                placeholder="Search grant history..."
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
              <ActivityIndicator size="large" color={STAFF_PRIMARY} />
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
                name="flash-outline"
                size={44}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No grants recorded yet
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                {searchQuery
                  ? `No matches for "${searchQuery}"`
                  : "Points you grant to members will appear here."}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const isPositive = item.points_delta > 0;
          return (
            <TouchableOpacity
              style={[
                styles.historyCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => setSelectedItem(item)}
              activeOpacity={0.85}
            >
              <View
                style={[
                  styles.iconBg,
                  {
                    backgroundColor: isPositive
                      ? "rgba(59, 130, 246, 0.12)"
                      : "rgba(239, 68, 68, 0.12)",
                  },
                ]}
              >
                <Ionicons
                  name={isPositive ? "flash" : "remove-circle"}
                  size={22}
                  color={isPositive ? STAFF_PRIMARY : "#EF4444"}
                />
              </View>
              <View style={styles.historyInfo}>
                <Text
                  style={[styles.historyReason, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {item.reason || item.action.replace(/_/g, " ")}
                </Text>
                <Text style={[styles.historyDate, { color: colors.textMuted }]}>
                  {new Date(item.created_at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              </View>
              <View
                style={[
                  styles.ptsBadge,
                  {
                    backgroundColor: isPositive
                      ? "rgba(59, 130, 246, 0.12)"
                      : "rgba(239, 68, 68, 0.12)",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.ptsBadgeText,
                    { color: isPositive ? STAFF_PRIMARY : "#EF4444" },
                  ]}
                >
                  {isPositive ? `+${item.points_delta}` : item.points_delta} PTS
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Detail Drawer */}
      <BottomSheetDrawer
        visible={!!selectedItem}
        onClose={() => setSelectedItem(null)}
      >
        {selectedItem && (
          <View style={styles.drawerBody}>
            <View style={styles.drawerHeader}>
              <View
                style={[
                  styles.drawerIconBg,
                  {
                    backgroundColor:
                      selectedItem.points_delta > 0
                        ? "rgba(59, 130, 246, 0.15)"
                        : "rgba(239, 68, 68, 0.15)",
                  },
                ]}
              >
                <Ionicons
                  name={
                    selectedItem.points_delta > 0 ? "flash" : "remove-circle"
                  }
                  size={28}
                  color={
                    selectedItem.points_delta > 0 ? STAFF_PRIMARY : "#EF4444"
                  }
                />
              </View>
              <Text style={[styles.drawerTitle, { color: colors.text }]}>
                Grant Details
              </Text>
            </View>
            <View
              style={[
                styles.drawerDetailCard,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              {[
                {
                  label: "Action",
                  value: selectedItem.action.replace(/_/g, " ").toUpperCase(),
                },
                { label: "Description", value: selectedItem.reason || "N/A" },
                {
                  label: "Points",
                  value: `${selectedItem.points_delta > 0 ? "+" : ""}${selectedItem.points_delta} PTS`,
                  color:
                    selectedItem.points_delta > 0 ? STAFF_PRIMARY : "#EF4444",
                },
                {
                  label: "Date & Time",
                  value: new Date(selectedItem.created_at).toLocaleString(),
                },
                {
                  label: "Reference",
                  value: `${selectedItem.id.slice(0, 18)}...`,
                  mono: true,
                },
              ].map((row, i, arr) => (
                <View
                  key={row.label}
                  style={[
                    styles.detailRow,
                    i === arr.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <Text
                    style={[styles.detailLabel, { color: colors.textMuted }]}
                  >
                    {row.label}
                  </Text>
                  <Text
                    style={[
                      styles.detailValue,
                      { color: (row as any).color || colors.text },
                      (row as any).mono && styles.detailValueMono,
                    ]}
                  >
                    {row.value}
                  </Text>
                </View>
              ))}
            </View>
            <TouchableOpacity
              style={[
                styles.drawerCloseBtn,
                { backgroundColor: STAFF_PRIMARY },
              ]}
              onPress={() => setSelectedItem(null)}
              activeOpacity={0.85}
            >
              <Text style={styles.drawerCloseBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        )}
      </BottomSheetDrawer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { paddingBottom: 40 },
  headerBlock: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },
  statsRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  statCard: {
    flex: 1,
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    alignItems: "center",
    gap: 4,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 10,
  
    marginBottom: 8,
},
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    padding: 0,
  },
  loaderContainer: { paddingVertical: 40, alignItems: "center" },
  emptyCard: {
    marginHorizontal: 20,
    padding: 32,
    borderRadius: 10,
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
  historyCard: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    borderRadius: 10,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
  },
  iconBg: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  historyInfo: { flex: 1, marginRight: 8 },
  historyReason: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  historyDate: { fontSize: 11, fontFamily: "Inter_500Medium", marginTop: 2 },
  ptsBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  ptsBadgeText: {
    fontSize: 13,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
  },
  drawerBody: { paddingVertical: 8 },
  drawerHeader: { alignItems: "center", marginBottom: 20 },
  drawerIconBg: {
    width: 56,
    height: 56,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  drawerTitle: {
    fontSize: 20,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  drawerDetailCard: {
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(148, 163, 184, 0.15)",
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    maxWidth: "60%",
    textAlign: "right",
  },
  detailValueMono: { fontSize: 12, fontFamily: "monospace" },
  drawerCloseBtn: {
    height: 50,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  drawerCloseBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
});

import { backOrReplace } from '@/utils/back-navigation';
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type AuditLogRow = Database["public"]["Tables"]["audit_logs"]["Row"];
type ProofSubmissionRow =
  Database["public"]["Tables"]["proof_submissions"]["Row"];

const STAFF_PRIMARY = "#3B82F6";

export default function StaffPerformanceScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();

  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [approvals, setApprovals] = useState<ProofSubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    if (!profile?.id) return;
    try {
      const [{ data: logs }, { data: subs }] = await Promise.all([
        supabase
          .from("audit_logs")
          .select("*")
          .eq("actor_id", profile.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("proof_submissions")
          .select("*")
          .eq("reviewer_id", profile.id)
          .order("created_at", { ascending: false }),
      ]);
      if (logs) setAuditLogs(logs);
      if (subs) setApprovals(subs);
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Computed stats
  const totalPointsGranted = auditLogs
    .filter((l) => l.points_delta > 0)
    .reduce((sum, l) => sum + l.points_delta, 0);
  const totalApproved = approvals.filter((s) => s.status === "approved").length;
  const totalRejected = approvals.filter((s) => s.status === "rejected").length;
  const totalReviewed = approvals.length;
  const approvalRate =
    totalReviewed > 0 ? Math.round((totalApproved / totalReviewed) * 100) : 0;

  // This week's grants
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const thisWeekGrants = auditLogs
    .filter((l) => l.points_delta > 0 && new Date(l.created_at) > weekAgo)
    .reduce((sum, l) => sum + l.points_delta, 0);

  const stats = [
    {
      label: "Total Pts Granted",
      value: totalPointsGranted.toLocaleString(),
      icon: "flash" as const,
      color: STAFF_PRIMARY,
    },
    {
      label: "This Week",
      value: thisWeekGrants.toLocaleString(),
      icon: "trending-up" as const,
      color: "#10B981",
    },
    {
      label: "Quests Approved",
      value: String(totalApproved),
      icon: "checkmark-circle" as const,
      color: "#10B981",
    },
    {
      label: "Quests Rejected",
      value: String(totalRejected),
      icon: "close-circle" as const,
      color: "#EF4444",
    },
    {
      label: "Approval Rate",
      value: `${approvalRate}%`,
      icon: "stats-chart" as const,
      color: STAFF_PRIMARY,
    },
    {
      label: "Total Actions",
      value: String(auditLogs.length),
      icon: "list" as const,
      color: colors.textMuted,
    },
  ];

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => backOrReplace(router, '/staff/profile')}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          My Performance
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={STAFF_PRIMARY}
          />
        }
      >
        {loading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={STAFF_PRIMARY} />
          </View>
        ) : (
          <>
            {/* Hero Summary Card */}
            <View style={[styles.heroCard, { backgroundColor: STAFF_PRIMARY }]}>
              <Text style={styles.heroLabel}>TOTAL POINTS GRANTED</Text>
              <View style={styles.heroBalanceRow}>
                <Text style={styles.heroNumber}>
                  {totalPointsGranted.toLocaleString()}
                </Text>
                <Text style={styles.heroPtsUnit}>PTS</Text>
              </View>
              <Text style={styles.heroSub}>
                +{thisWeekGrants.toLocaleString()} pts this week
              </Text>
            </View>

            {/* Stats Grid */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Activity Overview
            </Text>
            <View style={styles.statsGrid}>
              {stats.map((stat) => (
                <View
                  key={stat.label}
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: colors.cardBackground,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.statIconBg,
                      { backgroundColor: `${stat.color}18` },
                    ]}
                  >
                    <Ionicons name={stat.icon} size={20} color={stat.color} />
                  </View>
                  <Text style={[styles.statNumber, { color: colors.text }]}>
                    {stat.value}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>

            {/* Approval Rate Progress Card */}
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.text, marginTop: 8 },
              ]}
            >
              Review Performance
            </Text>
            <View
              style={[
                styles.progressCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.progressHeader}>
                <Text style={[styles.progressTitle, { color: colors.text }]}>
                  Quest Approval Rate
                </Text>
                <Text style={[styles.progressPct, { color: STAFF_PRIMARY }]}>
                  {approvalRate}%
                </Text>
              </View>
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: colors.inputBackground },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${approvalRate}%`,
                      backgroundColor:
                        approvalRate >= 70
                          ? "#10B981"
                          : approvalRate >= 40
                            ? "#F59E0B"
                            : "#EF4444",
                    },
                  ]}
                />
              </View>
              <View style={styles.progressFooterRow}>
                <View style={styles.progressFooterItem}>
                  <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                  <Text
                    style={[
                      styles.progressFooterText,
                      { color: colors.textMuted },
                    ]}
                  >
                    {totalApproved} approved
                  </Text>
                </View>
                <View style={styles.progressFooterItem}>
                  <Ionicons name="close-circle" size={14} color="#EF4444" />
                  <Text
                    style={[
                      styles.progressFooterText,
                      { color: colors.textMuted },
                    ]}
                  >
                    {totalRejected} rejected
                  </Text>
                </View>
                <View style={styles.progressFooterItem}>
                  <Ionicons name="list" size={14} color={colors.textMuted} />
                  <Text
                    style={[
                      styles.progressFooterText,
                      { color: colors.textMuted },
                    ]}
                  >
                    {totalReviewed} total
                  </Text>
                </View>
              </View>
            </View>

            {/* Recent Grants Preview */}
            {auditLogs.length > 0 && (
              <>
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: colors.text, marginTop: 8 },
                  ]}
                >
                  Recent Grants
                </Text>
                {auditLogs.slice(0, 5).map((item) => (
                  <View
                    key={item.id}
                    style={[
                      styles.recentRow,
                      {
                        backgroundColor: colors.cardBackground,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.recentIconBg,
                        { backgroundColor: "rgba(59, 130, 246, 0.12)" },
                      ]}
                    >
                      <Ionicons name="flash" size={18} color={STAFF_PRIMARY} />
                    </View>
                    <View style={styles.recentInfo}>
                      <Text
                        style={[styles.recentReason, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {item.reason || item.action.replace(/_/g, " ")}
                      </Text>
                      <Text
                        style={[styles.recentDate, { color: colors.textMuted }]}
                      >
                        {new Date(item.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                    <Text style={[styles.recentPts, { color: STAFF_PRIMARY }]}>
                      +{item.points_delta}
                    </Text>
                  </View>
                ))}
                <TouchableOpacity
                  style={[styles.viewAllBtn, { borderColor: colors.border }]}
                  onPress={() => router.push("/staff/profile/grant-history")}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.viewAllText, { color: STAFF_PRIMARY }]}>
                    View Full Grant History
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={STAFF_PRIMARY}
                  />
                </TouchableOpacity>
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "800", fontFamily: "Inter_700Bold" },
  container: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
  loaderContainer: { paddingVertical: 60, alignItems: "center" },
  heroCard: { borderRadius: 10, padding: 24, marginBottom: 24 },
  heroLabel: {
    fontSize: 11,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    color: "rgba(255,255,255,0.7)",
    letterSpacing: 1,
    marginBottom: 8,
  },
  heroBalanceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginBottom: 4,
  },
  heroNumber: { fontSize: 48, fontWeight: "900", color: "#FFFFFF" },
  heroPtsUnit: {
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    color: "rgba(255,255,255,0.8)",
  },
  heroSub: {
    fontSize: 13,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    color: "rgba(255,255,255,0.7)",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginBottom: 12,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    width: "47%",
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    alignItems: "flex-start",
    gap: 6,
  },
  statIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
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
  progressCard: {
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  progressTitle: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  progressPct: {
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 12,
  },
  progressFill: { height: "100%", borderRadius: 4 },
  progressFooterRow: { flexDirection: "row", justifyContent: "space-between" },
  progressFooterItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  progressFooterText: {
    fontSize: 12,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  recentIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  recentInfo: { flex: 1, marginRight: 8 },
  recentReason: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  recentDate: { fontSize: 11, fontFamily: "Inter_500Medium", marginTop: 2 },
  recentPts: { fontSize: 14, fontWeight: "800", fontFamily: "Inter_700Bold" },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  viewAllText: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
});

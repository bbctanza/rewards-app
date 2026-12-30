import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { WebPullToRefresh } from "@/components/ui/web-pull-to-refresh";

const ADMIN_PRIMARY = "#EF4444";

const AVATAR_PALETTE = [
  "#EF4444",
  "#F59E0B",
  "#10B981",
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
];
function getAvatarBgColor(nameOrId?: string) {
  if (!nameOrId) return AVATAR_PALETTE[0];
  let sum = 0;
  for (let i = 0; i < nameOrId.length; i++) sum += nameOrId.charCodeAt(i);
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
}

export default function AdminHomeDashboard() {
  const { profile, refreshProfile } = useAuth();
  const router = useRouter();
  const colors = useTheme();

  const [stats, setStats] = useState({
    memberCount: 0,
    questCount: 0,
    prizeCount: 0,
    auditCount: 0,
  });
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showOnboardingBanner, setShowOnboardingBanner] = useState(true);

  const fetchAdminStats = useCallback(async () => {
    try {
      setLoading(true);
      const [
        { count: memberCount },
        { count: questCount },
        { count: prizeCount },
        { count: auditCount },
        { data: logs },
      ] = await Promise.all([
        supabase.from("profiles").select("*", { count: "exact", head: true }),
        supabase.from("quests").select("*", { count: "exact", head: true }),
        supabase.from("prizes").select("*", { count: "exact", head: true }),
        supabase.from("audit_logs").select("*", { count: "exact", head: true }),
        supabase
          .from("audit_logs")
          .select(
            "id, action, points_delta, reason, created_at, recipient:profiles!recipient_id(display_name)",
          )
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

      setStats({
        memberCount: memberCount ?? 0,
        questCount: questCount ?? 0,
        prizeCount: prizeCount ?? 0,
        auditCount: auditCount ?? 0,
      });
      if (logs) setRecentLogs(logs);
    } catch (err) {
      console.error("Error fetching admin stats:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), fetchAdminStats()]);
    setRefreshing(false);
  }, [refreshProfile, fetchAdminStats]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAdminStats();
  }, [fetchAdminStats]);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor={ADMIN_PRIMARY}>
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={ADMIN_PRIMARY}
            />
          }
        >
        {/* Top Header Row */}
        <View style={styles.headerRow}>
          <View>
            <View
              style={[
                styles.roleBadge,
                { backgroundColor: "rgba(239, 68, 68, 0.12)" },
              ]}
            >
              <Text style={[styles.roleBadgeText, { color: ADMIN_PRIMARY }]}>
                ADMINISTRATOR
              </Text>
            </View>
            <Text style={[styles.nameText, { color: colors.text }]}>
              {profile?.display_name ?? "Admin"}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.avatarButton}
            onPress={() => router.navigate("/admin/profile")}
            activeOpacity={0.8}
          >
            {profile?.avatar_url ? (
              <Image
                source={{ uri: profile.avatar_url }}
                style={styles.topAvatarImage}
              />
            ) : (
              <View
                style={[
                  styles.topAvatarFallback,
                  {
                    backgroundColor: getAvatarBgColor(
                      profile?.display_name || profile?.id,
                    ),
                  },
                ]}
              >
                <Text style={styles.topAvatarInitial}>
                  {profile?.display_name
                    ? profile.display_name[0].toUpperCase()
                    : "A"}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* First-Time Admin Overview Banner */}
        {showOnboardingBanner && (
          <View
            style={[
              styles.onboardingBanner,
              { backgroundColor: "rgba(239, 68, 68, 0.08)", borderColor: "rgba(239, 68, 68, 0.2)" },
            ]}
          >
            <View style={styles.onboardingHeaderRow}>
              <View style={styles.onboardingTitleGroup}>
                <Ionicons name="shield-checkmark" size={17} color="#EF4444" />
                <Text style={styles.onboardingTitleText}>
                  System Administration Guide
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowOnboardingBanner(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color="#B91C1C" />
              </TouchableOpacity>
            </View>
            <Text style={styles.onboardingBodyText}>
              Manage user roles, customize rewards & quests catalogs, and
              inspect immutable audit logs for complete system transparency.
            </Text>
          </View>
        )}

        {/* System Stats Overview Grid */}
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          System Overview
        </Text>
        <View style={styles.statsGrid}>
          {/* Members Stat */}
          <View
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
                styles.statIconBadge,
                { backgroundColor: "rgba(59, 130, 246, 0.12)" },
              ]}
            >
              <Ionicons name="people-outline" size={22} color="#3B82F6" />
            </View>
            <Text style={[styles.statNumber, { color: colors.text }]}>
              {stats.memberCount}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              Total Members
            </Text>
          </View>

          {/* Quests Stat */}
          <View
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
                styles.statIconBadge,
                { backgroundColor: "rgba(16, 185, 129, 0.12)" },
              ]}
            >
              <Ionicons name="compass-outline" size={22} color="#10B981" />
            </View>
            <Text style={[styles.statNumber, { color: colors.text }]}>
              {stats.questCount}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              Active Quests
            </Text>
          </View>

          {/* Rewards Stat */}
          <View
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
                styles.statIconBadge,
                { backgroundColor: "rgba(245, 158, 11, 0.12)" },
              ]}
            >
              <Ionicons name="trophy-outline" size={22} color="#F59E0B" />
            </View>
            <Text style={[styles.statNumber, { color: colors.text }]}>
              {stats.prizeCount}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              Rewards Catalog
            </Text>
          </View>

          {/* Audit Logs Stat */}
          <View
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
                styles.statIconBadge,
                { backgroundColor: "rgba(239, 68, 68, 0.12)" },
              ]}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={22}
                color={ADMIN_PRIMARY}
              />
            </View>
            <Text style={[styles.statNumber, { color: colors.text }]}>
              {stats.auditCount}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>
              Audit Logs
            </Text>
          </View>
        </View>

        {/* Quick Management Actions */}
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          Quick Actions
        </Text>
        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={[
              styles.actionCard,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.navigate("/admin/rewards")}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.actionIconBox,
                { backgroundColor: "rgba(239, 68, 68, 0.12)" },
              ]}
            >
              <Ionicons name="gift-outline" size={22} color={ADMIN_PRIMARY} />
            </View>
            <Text style={[styles.actionTitle, { color: colors.text }]}>
              Manage Rewards
            </Text>
            <Text style={[styles.actionSub, { color: colors.textMuted }]}>
              Catalog & Claims
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionCard,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.navigate("/admin/quests")}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.actionIconBox,
                { backgroundColor: "rgba(16, 185, 129, 0.12)" },
              ]}
            >
              <Ionicons name="compass-outline" size={22} color="#10B981" />
            </View>
            <Text style={[styles.actionTitle, { color: colors.text }]}>
              Manage Quests
            </Text>
            <Text style={[styles.actionSub, { color: colors.textMuted }]}>
              Tasks & Submissions
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={[
              styles.actionCard,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.navigate("/admin/profile/users-mgr")}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.actionIconBox,
                { backgroundColor: "rgba(59, 130, 246, 0.12)" },
              ]}
            >
              <Ionicons
                name="people-circle-outline"
                size={22}
                color="#3B82F6"
              />
            </View>
            <Text style={[styles.actionTitle, { color: colors.text }]}>
              User Roles
            </Text>
            <Text style={[styles.actionSub, { color: colors.textMuted }]}>
              Permissions & Roles
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionCard,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
            onPress={() => router.navigate("/admin/profile/audit-logs" as any)}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.actionIconBox,
                { backgroundColor: "rgba(239, 68, 68, 0.12)" },
              ]}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={22}
                color={ADMIN_PRIMARY}
              />
            </View>
            <Text style={[styles.actionTitle, { color: colors.text }]}>
              Audit Logs
            </Text>
            <Text style={[styles.actionSub, { color: colors.textMuted }]}>
              Full Activity Trail
            </Text>
          </TouchableOpacity>
        </View>

        {/* Recent Audit Activity */}
        <View style={styles.sectionHeaderRow}>
          <Text
            style={[
              styles.sectionHeading,
              { color: colors.text, marginBottom: 0 },
            ]}
          >
            Recent System Activity
          </Text>
          <TouchableOpacity onPress={() => router.navigate("/admin/profile/audit-logs" as any)}>
            <Text style={[styles.seeAllText, { color: ADMIN_PRIMARY }]}>
              View All
            </Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="small" color={ADMIN_PRIMARY} />
          </View>
        ) : recentLogs.length === 0 ? (
          <View
            style={[
              styles.emptyLogCard,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="time-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyLogTitle, { color: colors.text }]}>
              No Recent Activity
            </Text>
            <Text style={[styles.emptyLogSub, { color: colors.textMuted }]}>
              System events and audit records will appear here.
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.logsCardContainer,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
          >
            {recentLogs.map((item, index) => {
              const recipientObj = Array.isArray(item.recipient)
                ? item.recipient[0]
                : item.recipient;
              const isPositive = (item.points_delta ?? 0) > 0;
              const dateStr = new Date(item.created_at).toLocaleDateString(
                undefined,
                {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                },
              );

              return (
                <React.Fragment key={item.id}>
                  <View style={styles.logRow}>
                    <View
                      style={[
                        styles.logIconBox,
                        {
                          backgroundColor: isPositive
                            ? "rgba(16, 185, 129, 0.12)"
                            : "rgba(239, 68, 68, 0.12)",
                        },
                      ]}
                    >
                      <Ionicons
                        name={
                          isPositive
                            ? "arrow-up-circle-outline"
                            : "arrow-down-circle-outline"
                        }
                        size={20}
                        color={isPositive ? "#10B981" : "#EF4444"}
                      />
                    </View>
                    <View style={styles.logInfoCol}>
                      <Text
                        style={[styles.logActionTitle, { color: colors.text }]}
                      >
                        {item.action || "System Event"}
                      </Text>
                      <Text
                        style={[styles.logSubText, { color: colors.textMuted }]}
                      >
                        {recipientObj?.display_name
                          ? `User: ${recipientObj.display_name}`
                          : dateStr}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.logPointsDelta,
                        { color: isPositive ? "#10B981" : "#EF4444" },
                      ]}
                    >
                      {isPositive ? `+${item.points_delta}` : item.points_delta} PTS
                    </Text>
                  </View>
                  {index < recentLogs.length - 1 && (
                    <View
                      style={[
                        styles.logDivider,
                        { backgroundColor: colors.border },
                      ]}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </View>
        )}
      </ScrollView>
      </WebPullToRefresh>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    alignSelf: "flex-start",
    marginBottom: 4,
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: 0.5,
  },
  greetingText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  nameText: {
    fontSize: 22,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  avatarButton: {
    borderRadius: 9999,
  },
  topAvatarImage: {
    width: 48,
    height: 48,
    borderRadius: 9999,
  },
  topAvatarFallback: {
    width: 48,
    height: 48,
    borderRadius: 9999,
    justifyContent: "center",
    alignItems: "center",
  },
  topAvatarInitial: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    fontFamily: "Inter_800ExtraBold",
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 12,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: "45%",
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  statNumber: {
    fontSize: 26,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  statLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  quickActionsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  actionCard: {
    flex: 1,
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
  },
  actionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  actionSub: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  loaderBox: {
    paddingVertical: 24,
    alignItems: "center",
  },
  emptyLogCard: {
    borderRadius: 10,
    padding: 24,
    borderWidth: 1,
    alignItems: "center",
  },
  emptyLogTitle: {
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    marginTop: 8,
  },
  emptyLogSub: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
    textAlign: "center",
  },
  logsCardContainer: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 20,
  },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },
  logIconBox: {
    width: 36,
    height: 36,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  logInfoCol: {
    flex: 1,
  },
  logActionTitle: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  logSubText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginTop: 2,
  },
  logPointsDelta: {
    fontSize: 14,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  logDivider: {
    height: 1,
  },

  // Onboarding Banner
  onboardingBanner: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  onboardingHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  onboardingTitleGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  onboardingTitleText: {
    color: "#B91C1C",
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  onboardingBodyText: {
    color: "#B91C1C",
    fontSize: 13,
    lineHeight: 18,
    fontFamily: "Inter_500Medium",
  },
});

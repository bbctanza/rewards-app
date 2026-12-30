import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';

const AVATAR_PALETTE = ['#3B82F6', '#10B981', '#6366F1', '#F59E0B', '#EC4899', '#8B5CF6'];
function getAvatarBgColor(nameOrId?: string) {
  if (!nameOrId) return AVATAR_PALETTE[0];
  let sum = 0;
  for (let i = 0; i < nameOrId.length; i++) sum += nameOrId.charCodeAt(i);
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
}

export default function StaffDashboard() {
  const { profile, refreshProfile } = useAuth();
  const router = useRouter();
  const colors = useTheme();

  const [pointsToday, setPointsToday] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [memberCount, setMemberCount] = useState(0);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showOnboardingBanner, setShowOnboardingBanner] = useState(true);

  const fetchDashboardStats = useCallback(async () => {
    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const { data: logsToday } = await (supabase
        .from('audit_logs')
        .select('points_delta')
        .gte('created_at', startOfDay.toISOString())
        .gt('points_delta', 0) as any);

      const totalToday = (logsToday ?? []).reduce(
        (acc: number, curr: any) => acc + (curr.points_delta || 0), 0
      );
      setPointsToday(totalToday);

      const { count: pending } = await supabase
        .from('proof_submissions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');
      setPendingCount(pending ?? 0);

      const { count: students } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'user');
      setMemberCount(students ?? 0);

      const { data: logs } = await supabase
        .from('audit_logs')
        .select(`
          id,
          action,
          points_delta,
          reason,
          created_at,
          recipient:profiles!recipient_id(display_name)
        `)
        .order('created_at', { ascending: false })
        .limit(8);

      if (logs) setRecentLogs(logs);
    } catch (err) {
      console.error('Error fetching staff dashboard stats:', err);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), fetchDashboardStats()]);
    setRefreshing(false);
  }, [refreshProfile, fetchDashboardStats]);

  useEffect(() => {
    let isMounted = true;
    const loadStats = async () => {
      await fetchDashboardStats();
    };
    loadStats();
    return () => {
      isMounted = false;
    };
  }, [fetchDashboardStats]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor="#3B82F6">
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#3B82F6"
            />
          }>

        {/* Top Header */}
        <View style={styles.headerRow}>
          <View>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>STAFF</Text>
            </View>
            <Text style={[styles.nameText, { color: colors.text }]}>
              {profile?.display_name ?? 'Staff Member'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.avatarButton}
            onPress={() => router.navigate('/staff/profile')}
            activeOpacity={0.8}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.topAvatarImage} />
            ) : (
              <View
                style={[
                  styles.topAvatarFallback,
                  { backgroundColor: getAvatarBgColor(profile?.display_name || profile?.id) },
                ]}>
                <Text style={styles.topAvatarInitial}>
                  {profile?.display_name ? profile.display_name[0].toUpperCase() : 'S'}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* First-Time Staff Operational Banner */}
        {showOnboardingBanner && (
          <View style={[styles.onboardingBanner, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
            <View style={styles.onboardingHeaderRow}>
              <View style={styles.onboardingTitleGroup}>
                <Ionicons name="scan-circle" size={17} color="#3B82F6" />
                <Text style={styles.onboardingTitleText}>Staff Operations Guide</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowOnboardingBanner(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="close" size={18} color="#1D4ED8" />
              </TouchableOpacity>
            </View>
            <Text style={styles.onboardingBodyText}>
              Use the floating QR Scanner FAB on Redemptions to scan student passes, or review quest proof submissions and grant points with mandatory audit logs.
            </Text>
          </View>
        )}

        {/* Hero Card (borderRadius: 10) */}
        <View style={[styles.heroCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          <View style={styles.heroTopRow}>
            <Text style={[styles.heroLabel, { color: colors.textMuted }]}>DISTRIBUTED TODAY</Text>
            <View style={styles.heroStatusBadge}>
              <Text style={styles.heroStatusBadgeText}>Active Session</Text>
            </View>
          </View>

          <View style={styles.heroValueRow}>
            <Text style={[styles.heroValue, { color: colors.text }]}>{pointsToday}</Text>
            <Text style={[styles.heroUnit, { color: '#3B82F6' }]}>PTS</Text>
          </View>

          <Text style={[styles.heroSub, { color: colors.textMuted }]}>
            Total points awarded across quests & manual grants today
          </Text>
        </View>

        {/* Stats Row (borderRadius: 10) */}
        <View style={styles.statsRow}>
          <TouchableOpacity
            style={[styles.statCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.navigate('/staff/submissions')}
            activeOpacity={0.85}>
            <View style={[styles.statIconBg, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
              <Ionicons name="time-outline" size={22} color="#F59E0B" />
            </View>
            <View style={styles.statTextContainer}>
              <Text style={[styles.statNumber, { color: colors.text }]}>{pendingCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Pending Approvals</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.navigate('/staff/submissions?tab=grant')}
            activeOpacity={0.85}>
            <View style={[styles.statIconBg, { backgroundColor: 'rgba(59, 130, 246, 0.12)' }]}>
              <Ionicons name="people-outline" size={22} color="#3B82F6" />
            </View>
            <View style={styles.statTextContainer}>
              <Text style={[styles.statNumber, { color: colors.text }]}>{memberCount}</Text>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>Active Members</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Quick Shortcuts (borderRadius: 10) */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        <View style={styles.shortcutsRow}>
          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.navigate('/staff/submissions')}
            activeOpacity={0.85}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
              <Ionicons name="checkmark-circle-outline" size={24} color="#F59E0B" />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>Approve</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>{pendingCount} pending</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.navigate('/staff/submissions?tab=grant')}
            activeOpacity={0.85}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(59, 130, 246, 0.12)' }]}>
              <Ionicons name="flash-outline" size={24} color="#3B82F6" />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>Give Points</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>Manual award</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.navigate('/staff/redemptions')}
            activeOpacity={0.85}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
              <Ionicons name="ribbon-outline" size={24} color="#10B981" />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>Claims</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>Fulfill code</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Distribution Log */}
        <View style={styles.feedHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Distribution Log</Text>
          <TouchableOpacity onPress={fetchDashboardStats}>
            <Text style={[styles.refreshText, { color: '#3B82F6' }]}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {recentLogs.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <Ionicons name="clipboard-outline" size={36} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.text }]}>No distributions recorded</Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              Points awarded by staff will appear here.
            </Text>
          </View>
        ) : (
          recentLogs.map((item) => {
            const isPositive = item.points_delta > 0;
            return (
              <View
                key={item.id}
                style={[styles.logCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                <View
                  style={[
                    styles.logIconBg,
                    {
                      backgroundColor: isPositive
                        ? 'rgba(16, 185, 129, 0.12)'
                        : 'rgba(239, 68, 68, 0.12)',
                    },
                  ]}>
                  <Ionicons
                    name={isPositive ? 'add-circle-outline' : 'remove-circle-outline'}
                    size={22}
                    color={isPositive ? '#10B981' : '#EF4444'}
                  />
                </View>

                <View style={styles.logInfo}>
                  <Text style={[styles.logRecipient, { color: colors.text }]} numberOfLines={1}>
                    {item.recipient?.display_name ?? 'Member'}
                  </Text>
                  <Text style={[styles.logReason, { color: colors.textMuted }]} numberOfLines={1}>
                    {item.reason || item.action.replace(/_/g, ' ')}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: isPositive
                        ? 'rgba(16, 185, 129, 0.12)'
                        : 'rgba(239, 68, 68, 0.12)',
                    },
                  ]}>
                  <Text style={[styles.statusBadgeText, { color: isPositive ? '#10B981' : '#EF4444' }]}>
                    {isPositive ? `+${item.points_delta}` : item.points_delta} PTS
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
      </WebPullToRefresh>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },

  // Header
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 4,
  },
  roleBadgeText: {
    color: '#3B82F6',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  nameText: { fontSize: 24, fontWeight: '800' },
  avatarButton: { padding: 2 },
  topAvatarImage: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  topAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topAvatarInitial: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },

  // Hero Card
  heroCard: {
    borderRadius: 10,
    padding: 22,
    borderWidth: 1,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  heroLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  heroStatusBadge: {
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  heroStatusBadgeText: { color: '#3B82F6', fontSize: 11, fontWeight: '700' },
  heroValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  heroValue: { fontSize: 48, fontWeight: '900', marginRight: 8 },
  heroUnit: { fontSize: 18, fontWeight: '800' },
  heroSub: { fontSize: 12 },

  // Stats Row
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard: {
    flex: 1,
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  statIconBg: {
    width: 42,
    height: 42,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statTextContainer: { flex: 1 },
  statNumber: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 11, fontWeight: '500', marginTop: 2 },

  // Shortcuts
  sectionTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
  shortcutsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  shortcutCard: {
    flex: 1,
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  shortcutIconBg: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  shortcutTitle: { fontSize: 14, fontWeight: '700' },
  shortcutSub: { fontSize: 11, marginTop: 2 },

  // Feed
  feedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  refreshText: { fontSize: 13, fontWeight: '600' },
  emptyCard: {
    borderRadius: 10,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
  },
  emptyText: { fontSize: 15, fontWeight: '700', marginTop: 8 },
  emptySub: { fontSize: 12, marginTop: 2 },
  logCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  logIconBg: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logInfo: { flex: 1, marginRight: 8 },
  logRecipient: { fontSize: 14, fontWeight: '700' },
  logReason: { fontSize: 12, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  statusBadgeText: { fontSize: 13, fontWeight: '800' },

  // Onboarding Banner
  onboardingBanner: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  onboardingHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  onboardingTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  onboardingTitleText: {
    color: '#1D4ED8',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  onboardingBodyText: {
    color: '#1D4ED8',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
  },
});

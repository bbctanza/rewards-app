import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';

export default function StaffDashboard() {
  const { profile, signOut } = useAuth();
  const router = useRouter();
  const colors = useTheme();

  const [pointsToday, setPointsToday] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [memberCount, setmemberCount] = useState(0);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDashboardStats = useCallback(async () => {
    try {
      // 1. Calculate points awarded today
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const { data: logsToday } = await (supabase
        .from('audit_logs')
        .select('points_delta')
        .gte('created_at', startOfDay.toISOString())
        .gt('points_delta', 0) as any);

      const totalToday = (logsToday ?? []).reduce((acc: number, curr: any) => acc + (curr.points_delta || 0), 0);
      setPointsToday(totalToday);

      // 2. Count pending proof submissions
      const { count: pending } = await supabase
        .from('proof_submissions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');

      setPendingCount(pending ?? 0);

      // 3. Count total students
      const { count: students } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'user');

      setmemberCount(students ?? 0);

      // 4. Fetch recent staff audit logs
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
        .limit(6);

      if (logs) setRecentLogs(logs);
    } catch (err) {
      console.error('Error fetching staff dashboard stats:', err);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDashboardStats();
    setRefreshing(false);
  }, [fetchDashboardStats]);

  useEffect(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#F59E0B"
          />
        }
        showsVerticalScrollIndicator={false}>

        {/* Top Header */}
        <View style={styles.headerRow}>
          <View>
            <View style={styles.roleBadge}>
              <Text style={styles.roleBadgeText}>LEADER PORTAL</Text>
            </View>
            <Text style={[styles.nameText, { color: colors.text }]}>
              {profile?.display_name ?? 'Leader'}
            </Text>
          </View>

          <TouchableOpacity style={styles.signOutButton} onPress={signOut}>
            <Ionicons name="log-out-outline" size={22} color="#EF4444" />
          </TouchableOpacity>
        </View>

        {/* Stats Overview Grid */}
        <View style={styles.statsGrid}>
          {/* Card 1: Points Awarded Today */}
          <View style={styles.heroStatCard}>
            <Text style={styles.heroStatLabel}>POINTS DISTRIBUTED TODAY</Text>
            <View style={styles.heroStatValueRow}>
              <Text style={styles.heroStatValue}>{pointsToday}</Text>
              <Text style={styles.heroStatUnit}>PTS</Text>
            </View>
            <Text style={styles.heroStatSub}>Total volume distributed to students</Text>
          </View>

          {/* Card 2: Pending Approvals */}
          <TouchableOpacity
            style={[styles.smallStatCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.push('/staff/approval')}>
            <View style={[styles.statIconBg, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
              <Ionicons name="time" size={22} color="#F59E0B" />
            </View>
            <Text style={[styles.statNumber, { color: colors.text }]}>{pendingCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Pending Approvals</Text>
          </TouchableOpacity>

          {/* Card 3: Total Students */}
          <TouchableOpacity
            style={[styles.smallStatCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.push('/staff/give-points')}>
            <View style={[styles.statIconBg, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
              <Ionicons name="people" size={22} color="#818CF8" />
            </View>
            <Text style={[styles.statNumber, { color: colors.text }]}>{memberCount}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Registered Members</Text>
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionCard, { backgroundColor: '#F59E0B' }]}
            onPress={() => router.push('/staff/approval')}
            activeOpacity={0.85}>
            <Ionicons name="checkmark-done-circle" size={24} color="#FFFFFF" />
            <Text style={styles.actionCardTitle}>Approval Queue</Text>
            <Text style={styles.actionCardSub}>{pendingCount} pending requests</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { backgroundColor: colors.primary }]}
            onPress={() => router.push('/staff/give-points')}
            activeOpacity={0.85}>
            <Ionicons name="flash" size={24} color="#FFFFFF" />
            <Text style={styles.actionCardTitle}>Give Points</Text>
            <Text style={styles.actionCardSub}>Manual override</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, { backgroundColor: '#8B5CF6' }]}
            onPress={() => router.push('/staff/redemptions')}
            activeOpacity={0.85}>
            <Ionicons name="gift" size={24} color="#FFFFFF" />
            <Text style={styles.actionCardTitle}>Reward Claims</Text>
            <Text style={styles.actionCardSub}>Verify redemptions</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Audit Log Activity */}
        <View style={styles.feedHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Distribution Log</Text>
          <TouchableOpacity onPress={onRefresh}>
            <Text style={[styles.refreshText, { color: '#F59E0B' }]}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {recentLogs.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <Ionicons name="clipboard-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.text }]}>No point distributions recorded</Text>
          </View>
        ) : (
          recentLogs.map((item) => {
            const isPositive = item.points_delta > 0;
            return (
              <View
                key={item.id}
                style={[styles.logRow, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                <View
                  style={[
                    styles.logIconBg,
                    {
                      backgroundColor: isPositive
                        ? 'rgba(16, 185, 129, 0.15)'
                        : 'rgba(239, 68, 68, 0.15)',
                    },
                  ]}>
                  <Ionicons
                    name={isPositive ? 'add' : 'remove'}
                    size={20}
                    color={isPositive ? '#10B981' : '#EF4444'}
                  />
                </View>

                <View style={styles.logInfo}>
                  <Text style={[styles.logRecipient, { color: colors.text }]}>
                    {item.recipient?.display_name ?? 'Member'}
                  </Text>
                  <Text style={[styles.logReason, { color: colors.textMuted }]}>
                    {item.reason || item.action}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.logDelta,
                    { color: isPositive ? '#10B981' : '#EF4444' },
                  ]}>
                  {isPositive ? `+${item.points_delta}` : item.points_delta} pts
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 4,
  },
  roleBadgeText: {
    color: '#F59E0B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  nameText: {
    fontSize: 24,
    fontWeight: '800',
  },
  signOutButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  statsGrid: {
    gap: 12,
    marginBottom: 24,
  },
  heroStatCard: {
    backgroundColor: '#78350F',
    borderRadius: 24,
    padding: 22,
    borderWidth: 1.2,
    borderColor: '#B45309',
  },
  heroStatLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FDE68A',
    letterSpacing: 1,
  },
  heroStatValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 4,
  },
  heroStatValue: {
    fontSize: 48,
    fontWeight: '900',
    color: '#FFFFFF',
    marginRight: 6,
  },
  heroStatUnit: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FCD34D',
  },
  heroStatSub: {
    fontSize: 12,
    color: '#FEF3C7',
  },
  smallStatCard: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  statIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 14,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
  },
  actionCard: {
    flex: 1,
    borderRadius: 20,
    padding: 18,
    justifyContent: 'center',
  },
  actionCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 8,
  },
  actionCardSub: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 2,
  },
  feedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  logIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logInfo: {
    flex: 1,
  },
  logRecipient: {
    fontSize: 14,
    fontWeight: '700',
  },
  logReason: {
    fontSize: 12,
    marginTop: 2,
  },
  logDelta: {
    fontSize: 14,
    fontWeight: '800',
  },
});

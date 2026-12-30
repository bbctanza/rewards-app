import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];
type ProofSubmissionRow = Database['public']['Tables']['proof_submissions']['Row'];

const MEMBER_PRIMARY = '#10B981';

export default function MemberPerformanceScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();

  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [submissions, setSubmissions] = useState<ProofSubmissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    if (!profile?.id) return;
    try {
      const [{ data: logs }, { data: subs }] = await Promise.all([
        supabase
          .from('audit_logs')
          .select('*')
          .eq('recipient_id', profile.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('proof_submissions')
          .select('*')
          .eq('student_id', profile.id)
          .order('created_at', { ascending: false }),
      ]);
      if (logs) setAuditLogs(logs);
      if (subs) setSubmissions(subs);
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
  const currentBalance = profile?.points_balance ?? 0;
  const totalEarned = auditLogs
    .filter((l) => l.points_delta > 0)
    .reduce((sum, l) => sum + l.points_delta, 0);
  const totalSpent = Math.abs(
    auditLogs
      .filter((l) => l.points_delta < 0)
      .reduce((sum, l) => sum + l.points_delta, 0)
  );

  const approvedQuests = submissions.filter((s) => s.status === 'approved').length;
  const pendingQuests = submissions.filter((s) => s.status === 'pending').length;
  const totalQuestsSubmitted = submissions.length;
  const completionRate =
    totalQuestsSubmitted > 0
      ? Math.round((approvedQuests / totalQuestsSubmitted) * 100)
      : 0;

  const stats = [
    {
      label: 'Points Earned',
      value: totalEarned.toLocaleString(),
      icon: 'sparkles' as const,
      color: '#10B981',
    },
    {
      label: 'Points Spent',
      value: totalSpent.toLocaleString(),
      icon: 'gift' as const,
      color: '#EF4444',
    },
    {
      label: 'Quests Completed',
      value: String(approvedQuests),
      icon: 'checkmark-done-circle' as const,
      color: '#3B82F6',
    },
    {
      label: 'Quests Pending',
      value: String(pendingQuests),
      icon: 'time' as const,
      color: '#F59E0B',
    },
    {
      label: 'Completion Rate',
      value: `${completionRate}%`,
      icon: 'stats-chart' as const,
      color: '#10B981',
    },
    {
      label: 'Total Submissions',
      value: String(totalQuestsSubmitted),
      icon: 'document-text' as const,
      color: colors.textMuted,
    },
  ];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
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
            tintColor={MEMBER_PRIMARY}
          />
        }
      >
        {loading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={MEMBER_PRIMARY} />
          </View>
        ) : (
          <>
            {/* Hero Summary Card */}
            <View style={[styles.heroCard, { backgroundColor: MEMBER_PRIMARY }]}>
              <Text style={styles.heroLabel}>CURRENT BALANCE</Text>
              <View style={styles.heroBalanceRow}>
                <Text style={styles.heroNumber}>
                  {currentBalance.toLocaleString()}
                </Text>
                <Text style={styles.heroPtsUnit}>PTS</Text>
              </View>
              <Text style={styles.heroSub}>
                Lifetime Earned: {totalEarned.toLocaleString()} PTS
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

            {/* Quest Completion Progress Card */}
            <Text
              style={[
                styles.sectionTitle,
                { color: colors.text, marginTop: 8 },
              ]}
            >
              Quest Progress Rate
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
                  Submission Approval Rate
                </Text>
                <Text style={[styles.progressPct, { color: MEMBER_PRIMARY }]}>
                  {completionRate}%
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
                      width: `${completionRate}%`,
                      backgroundColor:
                        completionRate >= 70
                          ? '#10B981'
                          : completionRate >= 40
                          ? '#F59E0B'
                          : '#EF4444',
                    },
                  ]}
                />
              </View>
              <View style={styles.progressFooterRow}>
                <View style={styles.progressFooterItem}>
                  <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                  <Text style={[styles.progressFooterText, { color: colors.textMuted }]}>
                    {approvedQuests} Approved
                  </Text>
                </View>
                <View style={styles.progressFooterItem}>
                  <Ionicons name="time" size={14} color="#F59E0B" />
                  <Text style={[styles.progressFooterText, { color: colors.textMuted }]}>
                    {pendingQuests} Pending
                  </Text>
                </View>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '800', fontFamily: 'Inter_700Bold' },
  container: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  loaderContainer: {
    paddingVertical: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroCard: {
    borderRadius: 10,
    padding: 22,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  heroLabel: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: 'Inter_800ExtraBold',
  },
  heroBalanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 4,
    marginBottom: 4,
  },
  heroNumber: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  heroPtsUnit: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 16,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  heroSub: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
    marginBottom: 10,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    width: '48%',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  statIconBg: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  statLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginTop: 2,
  },
  progressCard: {
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  progressTitle: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  progressPct: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: 'Inter_800ExtraBold',
  },
  progressTrack: {
    height: 10,
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
  },
  progressFooterRow: {
    flexDirection: 'row',
    gap: 16,
  },
  progressFooterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressFooterText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
});

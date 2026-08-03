import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import type { Database } from '@/types/database';

type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];

const AVATAR_PALETTE = ['#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', '#6366F1', '#14B8A6', '#F97316'];
function getAvatarBgColor(nameOrId?: string) {
  if (!nameOrId) return AVATAR_PALETTE[0];
  let sum = 0;
  for (let i = 0; i < nameOrId.length; i++) sum += nameOrId.charCodeAt(i);
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
}

export default function MemberDashboard() {
  const { profile, refreshProfile } = useAuth();
  const router = useRouter();
  const colors = useTheme();

  const [activities, setActivities] = useState<AuditLogRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchActivities = useCallback(async () => {
    if (!profile?.id) return;
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .eq('recipient_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (!error && data) {
      setActivities(data);
    }
  }, [profile?.id]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), fetchActivities()]);
    setRefreshing(false);
  }, [refreshProfile, fetchActivities]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  const points = profile?.points_balance ?? 0;
  
  let tierName = 'Rising Star 🌟';
  if (points >= 1000) tierName = 'Diamond Legend 💎';
  else if (points >= 500) tierName = 'Gold Achiever 🥇';
  else if (points >= 200) tierName = 'Silver Explorer 🥈';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primaryLight}
          />
        }
        showsVerticalScrollIndicator={false}>

        {/* Top Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greetingText, { color: colors.textMuted }]}>Welcome back,</Text>
            <Text style={[styles.nameText, { color: colors.text }]}>
              {profile?.display_name ?? 'Member'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.avatarButton}
            onPress={() => router.push('/student/profile')}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.topAvatarImage} />
            ) : (
              <View style={[styles.topAvatarFallback, { backgroundColor: getAvatarBgColor(profile?.display_name || profile?.id) }]}>
                <Text style={styles.topAvatarInitial}>
                  {profile?.display_name ? profile.display_name[0].toUpperCase() : 'M'}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Hero Points Card */}
        <View style={styles.pointsCard}>
          <View style={styles.tierBadge}>
            <Text style={styles.tierText}>{tierName}</Text>
          </View>

          <Text style={styles.balanceLabel}>CURRENT BALANCE</Text>
          <View style={styles.balanceRow}>
            <Text style={styles.balanceNumber}>{points}</Text>
            <Text style={styles.ptsUnit}>PTS</Text>
          </View>

          <View style={styles.cardActions}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={() => router.push('/student/quests')}
              activeOpacity={0.8}>
              <Ionicons name="add-circle" size={20} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Earn Points</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionBtn, styles.actionBtnOutline]}
              onPress={() => router.push('/student/rewards/index')}
              activeOpacity={0.8}>
              <Ionicons name="gift" size={18} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Shop Rewards</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick Shortcut Buttons */}
        <View style={styles.shortcutsRow}>
          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.push('/student/quests')}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
              <Ionicons name="compass-outline" size={24} color="#818CF8" />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>Quests</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>Earn points</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.push('/student/rewards')}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
              <Ionicons name="trophy-outline" size={24} color="#F59E0B" />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>Rewards</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>Claim items</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.push('/student/profile')}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Ionicons name="qr-code-outline" size={24} color="#10B981" />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>My QR</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>Scan code</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Activity Feed */}
        <View style={styles.feedHeaderRow}>
          <Text style={[styles.feedTitle, { color: colors.text }]}>Recent Activity</Text>
          <TouchableOpacity onPress={onRefresh}>
            <Text style={[styles.refreshText, { color: colors.primary }]}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {activities.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <Ionicons name="sparkles-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.text }]}>No activity yet!</Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>Complete quests to start earning points.</Text>
          </View>
        ) : (
          activities.map((item) => {
            const isPositive = item.points_delta > 0;
            return (
              <View key={item.id} style={[styles.activityCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                <View
                  style={[
                    styles.activityIconBg,
                    {
                      backgroundColor: isPositive
                        ? 'rgba(16, 185, 129, 0.15)'
                        : 'rgba(239, 68, 68, 0.15)',
                    },
                  ]}>
                  <Ionicons
                    name={isPositive ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'}
                    size={22}
                    color={isPositive ? '#10B981' : '#EF4444'}
                  />
                </View>

                <View style={styles.activityInfo}>
                  <Text style={[styles.activityReason, { color: colors.text }]}>
                    {item.reason || item.action.replace('_', ' ')}
                  </Text>
                  <Text style={[styles.activityDate, { color: colors.textMuted }]}>
                    {new Date(item.created_at).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.activityDelta,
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
    paddingBottom: 32,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greetingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  nameText: {
    fontSize: 24,
    fontWeight: '800',
  },
  avatarButton: {
    padding: 2,
  },
  topAvatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#F59E0B',
  },
  topAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F59E0B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topAvatarInitial: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  pointsCard: {
    backgroundColor: '#1E1B4B',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1.2,
    borderColor: '#3730A3',
    marginBottom: 24,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  tierBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
  },
  tierText: {
    color: '#E0E7FF',
    fontSize: 12,
    fontWeight: '700',
  },
  balanceLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#A5B4FC',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 4,
  },
  balanceNumber: {
    fontSize: 52,
    fontWeight: '900',
    color: '#FFFFFF',
    marginRight: 8,
  },
  ptsUnit: {
    fontSize: 18,
    fontWeight: '700',
    color: '#818CF8',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 18,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    height: 46,
    backgroundColor: '#4F46E5',
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  actionBtnOutline: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  shortcutsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
  },
  shortcutCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
  },
  shortcutIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  shortcutTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  shortcutSub: {
    fontSize: 11,
    marginTop: 2,
  },
  feedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  feedTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  refreshText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    marginTop: 4,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
  },
  activityIconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityInfo: {
    flex: 1,
  },
  activityReason: {
    fontSize: 14,
    fontWeight: '600',
  },
  activityDate: {
    fontSize: 11,
    marginTop: 2,
  },
  activityDelta: {
    fontSize: 15,
    fontWeight: '800',
  },
});

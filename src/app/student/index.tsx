import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Image,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import { BottomSheetDrawer } from '@/components/ui/bottom-sheet-drawer';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';
import type { Database } from '@/types/database';

type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];

const AVATAR_PALETTE = ['#10B981', '#6366F1', '#F59E0B', '#EC4899', '#3B82F6', '#14B8A6', '#8B5CF6', '#F97316'];
function getAvatarBgColor(nameOrId?: string) {
  if (!nameOrId) return AVATAR_PALETTE[0];
  let sum = 0;
  for (let i = 0; i < nameOrId.length; i++) sum += nameOrId.charCodeAt(i);
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
}

type FilterCategory = 'all' | 'earned' | 'redeemed';

export default function MemberDashboard() {
  const { profile, refreshProfile } = useAuth();
  const { showError, showSuccess } = useToast();
  const router = useRouter();
  const colors = useTheme();

  const [activities, setActivities] = useState<AuditLogRow[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('all');
  const [selectedActivity, setSelectedActivity] = useState<AuditLogRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showOnboardingBanner, setShowOnboardingBanner] = useState(true);

  const fetchActivities = useCallback(async () => {
    if (!profile?.id) return;
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .eq('recipient_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(20);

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

  // Realtime Notification Listener for Rejections & Acceptance
  useEffect(() => {
    if (!profile?.id) return;

    const channel = supabase
      .channel(`member_audit_logs_${profile.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'audit_logs',
          filter: `recipient_id=eq.${profile.id}`,
        },
        (payload) => {
          const newLog = payload.new as AuditLogRow;
          fetchActivities();
          refreshProfile();

          if (newLog.action === 'quest_rejected') {
            showError('Quest Submission Rejected ⚠️', newLog.reason || 'Leader reviewed your submission. Check Quests tab to resubmit.', 0);
          } else if (newLog.points_delta > 0) {
            showSuccess('Quest Proof Approved! 🎉', `+${newLog.points_delta} PTS awarded! ${newLog.reason || ''}`.trim(), 0);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id, fetchActivities, refreshProfile, showError, showSuccess]);

  const points = profile?.points_balance ?? 0;

  // Tier level calculation
  let tierName = 'Rising Star 🌟';
  let nextTierPoints = 200;
  let prevTierPoints = 0;

  if (points >= 1000) {
    tierName = 'Diamond Legend 💎';
    nextTierPoints = 2000;
    prevTierPoints = 1000;
  } else if (points >= 500) {
    tierName = 'Gold Achiever 🥇';
    nextTierPoints = 1000;
    prevTierPoints = 500;
  } else if (points >= 200) {
    tierName = 'Silver Explorer 🥈';
    nextTierPoints = 500;
    prevTierPoints = 200;
  }

  const tierProgress = Math.min(
    1,
    Math.max(0, (points - prevTierPoints) / (nextTierPoints - prevTierPoints))
  );

  // Filtered activity list based on search and category pill
  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      const matchCategory =
        selectedCategory === 'all' ||
        (selectedCategory === 'earned' && item.points_delta > 0) ||
        (selectedCategory === 'redeemed' && item.points_delta < 0);

      const q = searchQuery.toLowerCase().trim();
      if (!q) return matchCategory;

      const reasonText = (item.reason || '').toLowerCase();
      const actionText = item.action.replace(/_/g, ' ').toLowerCase();
      const rawActionText = item.action.toLowerCase();
      const pointsText = `${item.points_delta > 0 ? '+' : ''}${item.points_delta}`;

      const matchSearch =
        reasonText.includes(q) ||
        actionText.includes(q) ||
        rawActionText.includes(q) ||
        pointsText.toLowerCase().includes(q) ||
        item.points_delta.toString().includes(q);

      return matchCategory && matchSearch;
    });
  }, [activities, selectedCategory, searchQuery]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor={colors.primary}>
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }>

        {/* Top Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greetingText, { color: colors.textMuted }]}>Welcome back,</Text>
            <Text style={[styles.nameText, { color: colors.text }]}>{profile?.display_name ?? 'Member'}</Text>
          </View>
          <TouchableOpacity
            style={styles.avatarButton}
            onPress={() => router.navigate('/student/profile')}
            activeOpacity={0.8}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.topAvatarImage} />
            ) : (
              <View
                style={[
                  styles.topAvatarFallback,
                  { backgroundColor: getAvatarBgColor(profile?.display_name || profile?.id) },
                ]}>
                <Text style={styles.topAvatarInitial}>{profile?.display_name ? profile.display_name[0].toUpperCase() : 'M'}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* First-Run Onboarding Welcome Banner */}
        {showOnboardingBanner && (
          <View style={[styles.onboardingBanner, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
            <View style={styles.onboardingHeaderRow}>
              <View style={styles.onboardingTitleGroup}>
                <Ionicons name="sparkles" size={17} color="#10B981" />
                <Text style={styles.onboardingTitleText}>Welcome to Rewards App!</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowOnboardingBanner(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="close" size={18} color="#059669" />
              </TouchableOpacity>
            </View>
            <Text style={styles.onboardingBodyText}>
              Earn points by completing quests, redeem custom rewards, and present your QR Pass to staff at events!
            </Text>
          </View>
        )}

        {/* Hero Points Card (borderRadius: 22) */}
        <View style={[styles.pointsHeroCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          <View style={styles.heroTopRow}>
            <View style={styles.tierStatusBadge}>
              <Text style={styles.tierStatusBadgeText}>{tierName}</Text>
            </View>
            <Text style={[styles.pointsLabelText, { color: colors.textMuted }]}>REWARDS BALANCE</Text>
          </View>

          <View style={styles.balanceRow}>
            <Text style={[styles.balanceNumber, { color: colors.text }]}>{points}</Text>
            <Text style={[styles.ptsUnit, { color: colors.primary }]}>PTS</Text>
          </View>

          {/* Tier Progress Bar */}
          <View style={styles.progressContainer}>
            <View style={[styles.progressBarTrack, { backgroundColor: colors.inputBackground }]}>
              <View
                style={[
                  styles.progressBarFill,
                  { width: `${Math.round(tierProgress * 100)}%`, backgroundColor: colors.primary },
                ]}
              />
            </View>
            <View style={styles.progressTextRow}>
              <Text style={[styles.progressSubText, { color: colors.textMuted }]}>
                {points >= 1000 ? 'Max Tier reached!' : `${nextTierPoints - points} pts to next tier`}
              </Text>
              <Text style={[styles.progressSubText, { color: colors.textMuted }]}>
                {Math.round(tierProgress * 100)}%
              </Text>
            </View>
          </View>
        </View>

        {/* Quick Shortcut Buttons (borderRadius: 22) */}
        <View style={styles.shortcutsRow}>
          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.navigate('/student/quests')}
            activeOpacity={0.85}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
              <Ionicons name="compass-outline" size={24} color={colors.primary} />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>Quests</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>Earn points</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.navigate('/student/rewards')}
            activeOpacity={0.85}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(245, 158, 11, 0.12)' }]}>
              <Ionicons name="gift-outline" size={24} color="#F59E0B" />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>Rewards</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>Claim items</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shortcutCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.navigate('/student/profile')}
            activeOpacity={0.85}>
            <View style={[styles.shortcutIconBg, { backgroundColor: 'rgba(99, 102, 241, 0.12)' }]}>
              <Ionicons name="qr-code-outline" size={24} color="#6366F1" />
            </View>
            <Text style={[styles.shortcutTitle, { color: colors.text }]}>My QR</Text>
            <Text style={[styles.shortcutSub, { color: colors.textMuted }]}>Scan code</Text>
          </TouchableOpacity>
        </View>

        {/* Activity Section Header */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Activity</Text>
          <TouchableOpacity onPress={fetchActivities}>
            <Text style={[styles.refreshText, { color: colors.primary }]}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {/* Integrated Search Bar with Clear Icon */}
        <View style={[styles.searchContainer, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search activity description..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.searchClearBtn}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Pill Category Filter Scrollbar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pillCategoryContainer}>
          {(['all', 'earned', 'redeemed'] as FilterCategory[]).map((cat) => {
            const labels: Record<FilterCategory, string> = {
              all: 'All Activity',
              earned: 'Points Earned',
              redeemed: 'Rewards Claimed',
            };
            const isActive = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryPill,
                  {
                    backgroundColor: isActive ? colors.primary : colors.cardBackground,
                    borderColor: isActive ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setSelectedCategory(cat)}>
                <Text style={[styles.categoryPillText, { color: isActive ? '#FFFFFF' : colors.text }]}>
                  {labels[cat]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

      {/* Activity Detail Modal Drawer */}
        {filteredActivities.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <Ionicons name="sparkles-outline" size={36} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.text }]}>No activities found</Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              {searchQuery ? 'Try clearing your search query.' : 'Complete quests to earn points!'}
            </Text>
          </View>
        ) : (
          filteredActivities.map((item) => {
            const isPositive = item.points_delta > 0;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.activityCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                onPress={() => setSelectedActivity(item)}
                activeOpacity={0.8}>
                <View
                  style={[
                    styles.activityIconBg,
                    {
                      backgroundColor: isPositive
                        ? 'rgba(16, 185, 129, 0.12)'
                        : 'rgba(239, 68, 68, 0.12)',
                    },
                  ]}>
                  <Ionicons
                    name={isPositive ? 'arrow-down-circle' : 'arrow-up-circle'}
                    size={22}
                    color={isPositive ? '#10B981' : '#EF4444'}
                  />
                </View>

                <View style={styles.activityInfo}>
                  <Text style={[styles.activityReason, { color: colors.text }]} numberOfLines={1}>
                    {item.reason || item.action.replace(/_/g, ' ')}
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

                {/* Color-coded Status Badge */}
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
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </WebPullToRefresh>

      {/* Floating Bottom Sheet Drawer for Transaction Details */}
      <BottomSheetDrawer
        visible={!!selectedActivity}
        onClose={() => setSelectedActivity(null)}>
        {selectedActivity && (
          <View style={styles.drawerBody}>
            <View style={styles.drawerHeader}>
              <View
                style={[
                  styles.drawerIconBg,
                  {
                    backgroundColor:
                      selectedActivity.points_delta > 0
                        ? 'rgba(16, 185, 129, 0.15)'
                        : 'rgba(239, 68, 68, 0.15)',
                  },
                ]}>
                <Ionicons
                  name={selectedActivity.points_delta > 0 ? 'gift' : 'pricetag'}
                  size={28}
                  color={selectedActivity.points_delta > 0 ? '#10B981' : '#EF4444'}
                />
              </View>
              <Text style={[styles.drawerTitle, { color: colors.text }]}>Activity Details</Text>
            </View>

            <View style={[styles.drawerDetailCard, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Action</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedActivity.action.replace(/_/g, ' ').toUpperCase()}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Description</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{selectedActivity.reason || 'N/A'}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Points</Text>
                <Text
                  style={[
                    styles.detailValue,
                    {
                      color: selectedActivity.points_delta > 0 ? '#10B981' : '#EF4444',
                      fontWeight: '800',
                    },
                  ]}>
                  {selectedActivity.points_delta > 0
                    ? `+${selectedActivity.points_delta} PTS`
                    : `${selectedActivity.points_delta} PTS`}
                </Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Date & Time</Text>
                <Text style={[styles.detailValue, { color: colors.text }]}>{new Date(selectedActivity.created_at).toLocaleString()}</Text>
              </View>

              <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Reference</Text>
                <Text style={[styles.detailValueMono, { color: colors.textMuted }]}>{`${selectedActivity.id.slice(0, 18)}...`}</Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.drawerCloseBtn, { backgroundColor: colors.primary }]}
              onPress={() => setSelectedActivity(null)}
              activeOpacity={0.85}>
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
  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
  },

  // Header
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greetingText: { fontSize: 14, fontWeight: '500' },
  nameText: { fontSize: 24, fontWeight: '800' },
  avatarButton: { padding: 2 },
  topAvatarImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#10B981',
  },
  topAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topAvatarInitial: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },

  // Hero Card
  pointsHeroCard: {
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
    marginBottom: 12,
  },
  tierStatusBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 7,
  },
  tierStatusBadgeText: { color: '#10B981', fontSize: 12, fontWeight: '700' },
  pointsLabelText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 16,
  },
  balanceNumber: { fontSize: 48, fontWeight: '900', marginRight: 8 },
  ptsUnit: { fontSize: 18, fontWeight: '800' },

  // Progress Bar
  progressContainer: { marginBottom: 4 },
  progressBarTrack: { height: 8, borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
  progressBarFill: { height: '100%', borderRadius: 4 },
  progressTextRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressSubText: { fontSize: 11, fontWeight: '500' },

  // Shortcuts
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
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  shortcutTitle: { fontSize: 14, fontWeight: '700' },
  shortcutSub: { fontSize: 11, marginTop: 2 },

  // Section Header
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800' },
  refreshText: { fontSize: 13, fontWeight: '600' },

  // Search Bar
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 10,
    marginBottom: 16,
  },
  searchIcon: {},
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
    padding: 0,
  },
  searchClearBtn: { padding: 4 },

  // Category Pills
  pillCategoryContainer: { gap: 8, paddingBottom: 16 },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 7,
    borderWidth: 1,
  },
  categoryPillText: { fontSize: 13, fontWeight: '700' },

  // Activity Cards
  emptyCard: {
    borderRadius: 10,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    marginTop: 4,
  },
  emptyText: { fontSize: 16, fontWeight: '700', marginTop: 10 },
  emptySub: { fontSize: 13, marginTop: 4, textAlign: 'center' },
  activityCard: {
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
  activityIconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityInfo: { flex: 1, marginRight: 8 },
  activityReason: { fontSize: 14, fontWeight: '600' },
  activityDate: { fontSize: 11, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  statusBadgeText: { fontSize: 13, fontWeight: '800' },

  // Bottom Sheet Drawer
  drawerBody: { paddingVertical: 8 },
  drawerHeader: { alignItems: 'center', marginBottom: 20 },
  drawerIconBg: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  drawerTitle: { fontSize: 20, fontWeight: '800' },
  drawerDetailCard: {
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.15)',
  },
  detailLabel: { fontSize: 13, fontWeight: '500' },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    maxWidth: '60%',
    textAlign: 'right',
  },
  detailValueMono: { fontSize: 12, fontFamily: 'monospace' },
  drawerCloseBtn: {
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  drawerCloseBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },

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
    color: '#059669',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  onboardingBodyText: {
    color: '#047857',
    fontSize: 13,
    lineHeight: 18,
    fontFamily: 'Inter_500Medium',
  },
});

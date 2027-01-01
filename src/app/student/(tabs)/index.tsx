import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BeaconMark } from '@/components/beacon/beacon-auth-layout';
import { MemberHero, memberType } from '@/components/beacon/member-ui';
import { BeaconIcon } from '@/components/beacon/beacon-icons';
import { MemberPass } from '@/components/beacon/member-pass';
import { MemberEventView } from '@/components/beacon/member-event-view';
import { MemberModal } from '@/components/beacon/member-page';
import { memberTabClearance } from '@/components/beacon/member-tab-spacing';
import { MemberSkeleton } from '@/components/beacon/member-skeleton';
import { useAppTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import { BottomSheetDrawer } from '@/components/ui/bottom-sheet-drawer';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';
import { hasUnreadMemberNotices } from '@/utils/member-notifications';
import type { Database } from '@/types/database';

type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];

type QuestRow = Database['public']['Tables']['quests']['Row'];
type FeaturedQuest = Pick<QuestRow, 'id' | 'title' | 'points_reward' | 'description'>;
type QuestSubmission = Pick<Database['public']['Tables']['proof_submissions']['Row'], 'id' | 'quest_id' | 'status' | 'created_at'> & {
  quest: { title: string } | null;
};
type ActivityItem = { kind: 'transaction'; entry: AuditLogRow } | { kind: 'submission'; entry: QuestSubmission };

const homeColors = {
  light: { surface: '#FFFFFF', card: '#EBF0EB', quick: '#FFFFFF', text: '#15261E', secondary: '#63736A', link: '#006844', divider: '#E3E9E3', icon: '#C9E8D4', calendar: '#D8EDE1', pass: '#E1F3E8', reward: '#FFF0C4' },
  dark: { surface: '#111B16', card: '#22332A', quick: '#1F2D25', text: '#FFFFFF', secondary: '#C4D5C9', link: '#94E0B6', divider: '#34473A', icon: '#21573D', calendar: '#30463A', pass: '#30463A', reward: '#30463A' },
};

const activityLabels: Record<AuditLogRow['action'], string> = {
  quest_approved: 'Participation recorded',
  quest_claimed: 'Participation recorded',
  quest_rejected: 'Needs attention',
  staff_grant: 'Points awarded',
  prize_redeemed: 'Reward redeemed',
  points_revoked: 'Points adjusted',
};


export default function MemberDashboard() {
  const { profile, refreshProfile } = useAuth();
  const profileId = profile?.id;
  const { showError, showSuccess } = useToast();
  const router = useRouter();
  const isFocused = useIsFocused();
  const colors = useTheme();
  const { isDark } = useAppTheme();
  const palette = isDark ? homeColors.dark : homeColors.light;
  const insets = useSafeAreaInsets();

  const [activities, setActivities] = useState<AuditLogRow[]>([]);
  const [pending, setPending] = useState<QuestSubmission[]>([]);
  const [hasUnreadNotices, setHasUnreadNotices] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<AuditLogRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showEvent, setShowEvent] = useState(false);
  const [featuredQuest, setFeaturedQuest] = useState<FeaturedQuest | null>(null);
  const [completed, setCompleted] = useState<number | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [loadingHighlights, setLoadingHighlights] = useState(true);
  const [highlightsError, setHighlightsError] = useState(false);
  const [activityError, setActivityError] = useState(false);

  const fetchActivities = useCallback(async () => {
    if (!profileId) return;
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .eq('recipient_id', profileId)
        .order('created_at', { ascending: false })
        .limit(4);

      setActivityError(!!error);
      if (data) setActivities(data);
    } catch {
      setActivityError(true);
    } finally {
      setLoadingActivity(false);
    }
  }, [profileId]);

  const fetchHighlights = useCallback(async () => {
    if (!profileId) return;
    try {
    const [quests, submissions, completions] = await Promise.all([
      supabase.from('quests').select('id, title, description, points_reward, is_deleted, expires_at, current_claims, max_claims')
        .eq('is_active', true).order('created_at', { ascending: false }).limit(20),
      supabase.from('proof_submissions').select('id, quest_id, status, created_at, quest:quests(title)').eq('student_id', profileId)
        .in('status', ['approved', 'pending']).order('created_at', { ascending: false }),
      supabase.from('proof_submissions').select('id', { head: true, count: 'exact' })
        .eq('student_id', profileId).eq('status', 'approved'),
    ]);
    if (quests.error || submissions.error || completions.error) throw new Error('Could not load upcoming activities');
    setHighlightsError(false);
    setCompleted(completions.count ?? 0);
    if (!submissions.data) return;
    const records = submissions.data as QuestSubmission[];
    const submitted = new Set(records.map(({ quest_id }) => quest_id));
    setPending(records.filter((entry) => entry.status === 'pending').slice(0, 2));
    setFeaturedQuest(((quests.data ?? []) as (FeaturedQuest & Pick<QuestRow, 'is_deleted' | 'expires_at' | 'max_claims' | 'current_claims'>)[]).find((quest) =>
      !quest.is_deleted && !submitted.has(quest.id) &&
      (!quest.expires_at || new Date(quest.expires_at).getTime() > Date.now()) &&
      (quest.max_claims == null || quest.current_claims < quest.max_claims)
    ) ?? null);
    } catch {
      setHighlightsError(true);
    } finally {
      setLoadingHighlights(false);
    }
  }, [profileId]);

  const fetchUnreadNotices = useCallback(async () => {
    if (!profileId) return;
    const unread = await hasUnreadMemberNotices(profileId);
    setHasUnreadNotices(unread);
  }, [profileId]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshProfile(), fetchActivities(), fetchHighlights(), fetchUnreadNotices()]);
    } finally {
      setRefreshing(false);
    }
  }, [refreshProfile, fetchActivities, fetchHighlights, fetchUnreadNotices]);

  useFocusEffect(useCallback(() => {
    if (!profileId) return;
    fetchActivities();
    fetchHighlights();
    fetchUnreadNotices();
  }, [profileId, fetchActivities, fetchHighlights, fetchUnreadNotices]));

  // Realtime Notification Listener for Rejections & Acceptance
  useEffect(() => {
    if (!profileId) return;

    const channel = supabase
      .channel(`member_audit_logs_${profileId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'audit_logs',
          filter: `recipient_id=eq.${profileId}`,
        },
        (payload) => {
          const newLog = payload.new as AuditLogRow;
          fetchActivities();
          fetchHighlights().catch(() => {});
          fetchUnreadNotices();
          refreshProfile();

          if (newLog.action === 'quest_rejected') {
            showError('Quest submission returned', newLog.reason || 'Leader reviewed your submission. Check Quests tab to resubmit.', 0);
          } else if (newLog.points_delta > 0) {
            showSuccess('Points awarded', `+${newLog.points_delta} PTS awarded! ${newLog.reason || ''}`.trim(), 0);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profileId, fetchActivities, fetchHighlights, fetchUnreadNotices, refreshProfile, showError, showSuccess]);

  const name = profile?.display_name || 'Member';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  const points = (profile?.points_balance ?? 0).toLocaleString();
  const recent: ActivityItem[] = [
    ...activities.map((entry): ActivityItem => ({ kind: 'transaction', entry })),
    ...pending.map((entry): ActivityItem => ({ kind: 'submission', entry })),
  ];
  recent.sort((a, b) => new Date(b.entry.created_at).getTime() - new Date(a.entry.created_at).getTime());
  function openQuests() {
    router.navigate('/student/quests');
  }

  return (
    <SafeAreaView edges={['left', 'right']} style={[styles.screen, { backgroundColor: palette.surface }]}>
      {isFocused && <StatusBar style="light" />}
      <MemberHero home style={[styles.homeHero, { paddingTop: Math.max(59, insets.top + 15) }]}>
        <View style={styles.headerRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Profile" style={styles.profileShortcut}
            onPress={() => router.navigate('/student/profile')}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.headerCircle]}><Text style={styles.initials}>{initials}</Text></View>
            )}
            <View style={styles.profileCopy}>
              <Text style={styles.greeting}>Welcome back</Text>
              <Text style={styles.name} numberOfLines={2}>{name}</Text>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Activity updates" style={[styles.avatar, styles.headerCircle]}
            onPress={() => router.push('/student/profile/updates')}>
            {hasUnreadNotices
              ? <BeaconIcon name="notification" />
              : <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />}
          </Pressable>
        </View>
        <View pointerEvents="none" style={styles.heroMark}><BeaconMark width={112} /></View>
        <Text style={styles.pointsLabel}>Your points</Text>
        <View style={styles.balanceRow}>
          <Text style={styles.balanceNumber} adjustsFontSizeToFit numberOfLines={1}>{points}</Text>
          <Text style={styles.pointsUnit}>pts</Text>
        </View>
        <Text style={styles.completions}>
          {completed !== null ? `${completed} ${completed === 1 ? 'activity' : 'activities'} completed` : ' '}
        </Text>
      </MemberHero>

      <View style={[styles.quickActions, { backgroundColor: palette.quick }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Member pass" style={styles.quickAction} onPress={() => setShowPass(true)}>
          <View style={[styles.quickIcon, { backgroundColor: palette.pass }]}>
            <BeaconIcon name="person" tint={isDark ? '#FFFFFF' : '#006844'} />
          </View>
          <Text style={[styles.quickLabel, { color: palette.text }]}>Member pass</Text>
        </Pressable>
        <View style={[styles.quickDivider, { backgroundColor: palette.divider }]} />
        <Pressable accessibilityRole="button" accessibilityLabel="My rewards" style={styles.quickAction}
          onPress={() => router.navigate('/student/rewards')}>
          <View style={[styles.quickIcon, { backgroundColor: palette.reward }]}>
            <BeaconIcon name="ribbon" tint={isDark ? '#FFFFFF' : '#006844'} />
          </View>
          <Text style={[styles.quickLabel, { color: palette.text }]}>My rewards</Text>
        </Pressable>
      </View>

      <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor={colors.primary}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: memberTabClearance(insets.bottom) }]} showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>Up next</Text>
            <Pressable accessibilityRole="link" hitSlop={8} onPress={openQuests} style={styles.sectionLink}>
              <Text style={[styles.link, { color: palette.link }]}>View all</Text>
            </Pressable>
          </View>
          {loadingHighlights ? <MemberSkeleton kind="rows" count={1} label="Loading upcoming activities" /> : highlightsError && !featuredQuest ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Retry loading upcoming activities" onPress={fetchHighlights} style={styles.sectionLink}>
              <Text style={[styles.link, { color: palette.link }]}>Couldn’t load upcoming activities. Try again.</Text>
            </Pressable>
          ) : <Pressable
            accessibilityRole="button" accessibilityLabel={featuredQuest ? featuredQuest.title : 'Explore quests'}
            onPress={() => featuredQuest ? setShowEvent(true) : openQuests()}
            style={[styles.featured, { backgroundColor: palette.card }]}
          >
            <View style={[styles.featuredIcon, { backgroundColor: palette.calendar }]}>
              <BeaconIcon name="calendar" tint={isDark ? '#FFFFFF' : '#006844'} />
            </View>
            <View style={styles.featuredCopy}>
              <Text style={[styles.featuredTitle, { color: palette.text }]}>{featuredQuest?.title ?? 'No upcoming activities'}</Text>
              <Text style={[styles.featuredSub, { color: palette.secondary }]}>
                {featuredQuest ? `${featuredQuest.points_reward.toLocaleString()} points` : 'Check the Quests tab for updates.'}
              </Text>
              <Text style={[styles.link, { color: palette.link }]}>{featuredQuest ? 'View details  ›' : 'Explore quests  ›'}</Text>
            </View>
          </Pressable>}

          <View style={[styles.sectionHeader, styles.activityHeader]}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>Recent activity</Text>
            <Pressable accessibilityRole="link" hitSlop={8} style={styles.sectionLink}
              onPress={() => router.push('/student/profile/history')}>
              <Text style={[styles.link, { color: palette.link }]}>History</Text>
            </Pressable>
          </View>
          {recent.length === 0 && (
            loadingActivity ? <MemberSkeleton kind="rows" count={2} label="Loading recent activity" /> : activityError ? (
              <Pressable accessibilityRole="button" onPress={fetchActivities} style={styles.sectionLink}>
                <Text style={[styles.link, { color: palette.link }]}>Couldn’t load recent activity. Try again.</Text>
              </Pressable>
            ) : (
              <Text style={[styles.activitySub, { color: palette.secondary }]}>
                Your recent activity will appear here.
              </Text>
            )
          )}
          {recent.slice(0, 2).map((item, index) => {
            const transaction = item.kind === 'transaction' ? item.entry : null;
            const label = item.kind === 'submission'
              ? item.entry.quest?.title ?? 'Quest submission'
              : item.entry.reason || activityLabels[item.entry.action] || 'Points activity';
            const delta = transaction?.points_delta ?? 0;
            return (
              <View key={`${item.kind}-${item.entry.id}`}>
                {index > 0 && <View style={[styles.activityDivider, { backgroundColor: palette.divider }]} />}
                <Pressable accessibilityRole="button" accessibilityLabel={label} style={styles.activityRow}
                  onPress={() => {
                    if (item.kind === 'submission') {
                      router.navigate({ pathname: '/student/quests', params: { spotlight: item.entry.quest_id } });
                    } else {
                      setSelectedActivity(item.entry);
                    }
                  }}>
                  <View style={[styles.activityIcon, { backgroundColor: palette.icon }]}>
                    <BeaconIcon name={item.kind === 'submission' ? 'book' : delta < 0 ? 'ribbon' : 'check'}
                      tint={isDark ? '#C4EAD7' : '#006844'} />
                  </View>
                  <View style={styles.activityCopy}>
                    <Text style={[styles.activityTitle, { color: palette.text }]} numberOfLines={2}>{label}</Text>
                    <Text style={[styles.activitySub, { color: palette.secondary }]}>
                      {transaction ? activityLabels[transaction.action] ?? 'Points activity' : 'Awaiting review'}
                    </Text>
                  </View>
                  {delta !== 0 && (
                    <Text style={[styles.link, { color: delta < 0 ? (isDark ? '#FFB4AB' : '#A82732') : palette.link }]}>
                      {delta > 0 ? '+' : ''}{delta.toLocaleString()} pts
                    </Text>
                  )}
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      </WebPullToRefresh>

      <MemberPass visible={showPass} onClose={() => setShowPass(false)} />
      <MemberModal visible={showEvent && !!featuredQuest} onClose={() => setShowEvent(false)}>
        {featuredQuest && <MemberEventView title={featuredQuest.title} description={featuredQuest.description}
          onBack={() => setShowEvent(false)}
          onQuest={() => {
            setShowEvent(false);
            router.navigate({ pathname: '/student/quests', params: { spotlight: featuredQuest.id } });
          }} />}
      </MemberModal>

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
              <Text style={[styles.drawerTitle, { color: colors.text }]}>Activity details</Text>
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
  homeHero: { minHeight: 324, borderRadius: 0, borderBottomLeftRadius: 31, borderBottomRightRadius: 31, paddingHorizontal: 24, paddingBottom: 67, gap: 0 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 26 },
  profileShortcut: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  profileCopy: { flex: 1, minWidth: 0, gap: 3 },
  greeting: { fontFamily: 'Inter_400Regular', fontSize: 12, color: '#C4D5C9', includeFontPadding: false },
  name: { ...memberType.heading, color: '#FFFFFF', fontSize: 19 },
  avatar: { width: 44, height: 44, borderRadius: 9999 },
  headerCircle: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#335C49' },
  initials: { fontFamily: 'Inter_700Bold', fontSize: 15, color: '#FFFFFF', includeFontPadding: false },
  heroMark: { position: 'absolute', right: 32, top: 140, opacity: 0.24 },
  pointsLabel: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 18, color: '#D9F1E3', includeFontPadding: false },
  balanceRow: { flexDirection: 'row', alignItems: 'center', minHeight: 82, maxWidth: '90%', gap: 16 },
  balanceNumber: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 68, lineHeight: 82, flexShrink: 1, color: '#FFFFFF', includeFontPadding: false },
  pointsUnit: { fontFamily: 'Inter_500Medium', fontSize: 19, color: '#D9F1E3', includeFontPadding: false, marginTop: 10 },
  completions: { fontFamily: 'Inter_500Medium', fontSize: 14, lineHeight: 17, color: '#FFFFFF', includeFontPadding: false },
  quickActions: {
    flexDirection: 'row', alignItems: 'center', marginTop: -39, marginHorizontal: 24, marginBottom: 17,
    paddingHorizontal: 10, paddingVertical: 8, gap: 10, borderRadius: 23, zIndex: 1,
    shadowColor: '#10281B', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  quickAction: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  quickIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { ...memberType.label, flexShrink: 1, fontSize: 13, lineHeight: 18 },
  quickDivider: { width: 1, height: 32 },
  content: { paddingHorizontal: 24, paddingBottom: 8 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 44 },
  sectionTitle: { ...memberType.heading, fontSize: 21, flexShrink: 1 },
  sectionLink: { minHeight: 44, justifyContent: 'center' },
  link: { ...memberType.label, fontSize: 13, lineHeight: 18 },
  featured: { flexDirection: 'row', alignItems: 'center', gap: 15, minHeight: 106, padding: 15, marginTop: 9, borderRadius: 21 },
  featuredIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  featuredCopy: { flex: 1, minWidth: 0, gap: 5 },
  featuredTitle: { ...memberType.heading, fontSize: 17, lineHeight: 22 },
  featuredSub: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18, includeFontPadding: false },
  activityHeader: { marginTop: 24 },
  activityRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 8 },
  activityIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  activityCopy: { flex: 1, minWidth: 0, gap: 5 },
  activityTitle: { ...memberType.label, fontSize: 15, lineHeight: 18 },
  activitySub: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17, includeFontPadding: false },
  activityDivider: { height: StyleSheet.hairlineWidth, marginLeft: 60, marginTop: 4, marginBottom: 11 },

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
  drawerCloseBtnText: { ...memberType.button, color: '#FFFFFF', fontSize: 15 },

});

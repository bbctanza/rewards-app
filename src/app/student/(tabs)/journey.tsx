import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BeaconIcon } from '@/components/beacon/beacon-icons';
import { MemberEmpty, MemberSectionTitle, useMemberPalette } from '@/components/beacon/member-page';
import { MemberHeading, MemberHero, MemberRow, memberType } from '@/components/beacon/member-ui';
import { memberTabClearance } from '@/components/beacon/member-tab-spacing';
import { MemberSkeleton } from '@/components/beacon/member-skeleton';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

type Audit = Database['public']['Tables']['audit_logs']['Row'];
type Pending = { id: string; quest_id: string; created_at: string; quest: { title: string } | null };
type Journey = { completed: number; earned: number; activity: Audit[]; pending: Pending[] };

export default function MemberJourney() {
  const palette = useMemberPalette();
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  const profileId = useAuth().profile?.id;
  const loadJourney = useCallback(async (signal: AbortSignal): Promise<Journey> => {
    if (!profileId) throw new Error('Member unavailable');
    const [completed, earned, activity, pending] = await Promise.all([
      supabase.from('proof_submissions').select('id', { head: true, count: 'exact' })
        .eq('student_id', profileId).eq('status', 'approved').abortSignal(signal),
      supabase.from('audit_logs').select('points_delta').eq('recipient_id', profileId).gt('points_delta', 0).abortSignal(signal),
      supabase.from('audit_logs').select('*').eq('recipient_id', profileId).order('created_at', { ascending: false }).limit(8).abortSignal(signal),
      supabase.from('proof_submissions').select('id, quest_id, created_at, quest:quests(title)')
        .eq('student_id', profileId).eq('status', 'pending').order('created_at', { ascending: false }).limit(8).abortSignal(signal),
    ]);
    if (completed.error || earned.error || activity.error) throw new Error('Could not load journey');
    return {
      completed: completed.count ?? 0,
      earned: (earned.data as Pick<Audit, 'points_delta'>[]).reduce((total, entry) => total + entry.points_delta, 0),
      activity: activity.data,
      pending: (pending.data ?? []) as Pending[],
    };
  }, [profileId]);
  const { data: journey, loading, error, refresh } = useMemberData(loadJourney);
  const hasActivity = !!journey && (journey.completed > 0 || journey.activity.length > 0 || journey.pending.length > 0);
  const history = () => router.push('/student/profile/history');
  const entries = [
    ...(journey?.activity ?? []).map((entry) => ({ id: entry.id, created: entry.created_at,
      title: entry.reason || entry.action.replace(/_/g, ' '), subtitle: entry.action === 'prize_redeemed' ? 'Reward redeemed' : entry.action === 'quest_rejected' ? 'Needs attention' : entry.action === 'staff_grant' ? 'Points granted' : 'Participation recorded',
      points: entry.points_delta, questId: null })),
    ...(journey?.pending ?? []).map((entry) => ({ id: entry.id, created: entry.created_at,
      title: entry.quest?.title ?? 'Quest submission', subtitle: 'Awaiting review', points: 0, questId: entry.quest_id })),
  ].sort((a, b) => Date.parse(b.created) - Date.parse(a.created)).slice(0, 3);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: palette.surface }}>
      <WebPullToRefresh onRefresh={refresh} refreshing={loading && !!journey} tintColor={palette.link}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Math.max(24, 70 - top), paddingBottom: memberTabClearance(bottom) }]} refreshControl={<RefreshControl refreshing={loading && !!journey} onRefresh={refresh} tintColor={palette.link} colors={[palette.link]} />}>
        <MemberHeading title={hasActivity ? 'Your journey' : 'Journey'} description={hasActivity ? 'Keep track of your participation.' : undefined} />
        {loading && !journey && <MemberSkeleton hero kind="rows" label="Loading journey" />}
        {error && <MemberRow title="Couldn’t load your journey" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
        {journey && !hasActivity && <MemberEmpty title="No activity yet" description="Completed activities will appear here." icon="calendar-outline" />}
        {journey && hasActivity && (
          <>
            <MemberHero home style={styles.hero}>
              <View style={styles.balance}>
                <Text style={styles.heroLabel}>Activities completed</Text>
                <Text style={styles.number}>{journey.completed.toLocaleString()}</Text>
                <Text style={styles.heroLabel}>{journey.earned.toLocaleString()} points earned</Text>
              </View>
              <View style={styles.icon}><BeaconIcon name="ribbon" tint="#006844" /></View>
            </MemberHero>
            <View style={styles.section}>
              <MemberSectionTitle>Recent activity</MemberSectionTitle>
              <Pressable accessibilityRole="link" accessibilityLabel="History" hitSlop={10} onPress={history}>
                <Text style={[styles.link, { color: palette.link }]}>History</Text>
              </Pressable>
            </View>
            {entries.map((entry) => (
              <MemberRow key={entry.id} title={entry.title} description={entry.subtitle}
                icon={entry.questId ? 'book-outline' : entry.points < 0 ? 'ribbon-outline' : 'checkmark-outline'}
                trailing={entry.points !== 0 ? <Text style={[styles.link, { color: palette.link }]}>{entry.points > 0 ? '+' : ''}{entry.points} pts</Text> : undefined}
                onPress={entry.questId ? () => router.navigate({ pathname: '/student/quests', params: { spotlight: entry.questId! } }) : undefined}
              />
            ))}
          </>
        )}
      </ScrollView>
      </WebPullToRefresh>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24, gap: 12 },
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 174, borderRadius: 24, marginTop: 10, padding: 18 },
  balance: { flex: 1, gap: 6 },
  icon: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#D6F0DE', alignItems: 'center', justifyContent: 'center' },
  heroLabel: { fontFamily: 'Inter_500Medium', color: '#E1F3E8', fontSize: 14 },
  number: { fontFamily: 'PlusJakartaSans_500Medium', color: '#FFFFFF', fontSize: 56, includeFontPadding: false },
  section: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, gap: 12 },
  link: { ...memberType.label, fontSize: 13 },
});

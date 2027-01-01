import { useCallback } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { BeaconIcon } from '@/components/beacon/beacon-icons';
import { MemberSectionTitle, useMemberPalette } from '@/components/beacon/member-page';
import { MemberHeading, MemberHero, MemberRow, memberType } from '@/components/beacon/member-ui';
import { memberTabClearance } from '@/components/beacon/member-tab-spacing';
import { MemberSkeleton } from '@/components/beacon/member-skeleton';
import { WebPullToRefresh } from '@/components/ui/web-pull-to-refresh';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

type Reward = Database['public']['Tables']['prizes']['Row'];

export default function MemberRewardsScreen() {
  const palette = useMemberPalette();
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const load = useCallback(async (signal: AbortSignal): Promise<Reward[]> => {
    const { data, error } = await supabase.from('prizes').select('*').eq('is_active', true)
      .order('created_at', { ascending: false }).abortSignal(signal);
    if (error) throw error;
    return (data as Reward[]).filter((reward) => !reward.is_deleted &&
      (!reward.expires_at || Date.parse(reward.expires_at) > Date.now()));
  }, []);
  const { data, loading, error, refresh } = useMemberData(load);
  const previewRows: Reward[][] = [];
  const previewItems = data?.slice(0, 8) ?? [];
  for (let i = 0; i < previewItems.length; i += 2) {
    previewRows.push(previewItems.slice(i, i + 2));
  }
  const browse = () => router.push('/student/rewards/catalog');
  const history = () => router.push('/student/profile/history');
  const refreshRewards = useCallback(async () => { await Promise.allSettled([refreshProfile(), refresh()]); }, [refreshProfile, refresh]);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: palette.surface }}>
      <WebPullToRefresh onRefresh={refreshRewards} refreshing={loading && !!data} tintColor={palette.link}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Math.max(24, 70 - top), paddingBottom: memberTabClearance(bottom) }]}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={refreshRewards} tintColor={palette.link} colors={[palette.link]} />}>
        <MemberHeading title="Rewards" description="Save your points for something special." action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Achievements"
            onPress={() => router.push('/student/rewards/achievements')}
            hitSlop={8}
            style={({ pressed }) => [styles.actionButton, { backgroundColor: palette.field, opacity: pressed ? 0.75 : 1 }]}
          >
            <Ionicons name="trophy-outline" size={22} color={palette.link} />
          </Pressable>
        } />
        <MemberHero home style={styles.balance}>
          <View style={styles.balanceCopy}>
            <Text style={styles.balanceLabel}>Your points</Text>
            <Text style={styles.points}>{(profile?.points_balance ?? 0).toLocaleString()} <Text style={styles.unit}>pts</Text></Text>
            <Pressable accessibilityRole="link" accessibilityLabel="Points history" onPress={history} hitSlop={8}>
              <Text style={styles.balanceLabel}>Points history  ›</Text>
            </Pressable>
          </View>
          <View style={styles.rewardIcon}><BeaconIcon name="ribbon" tint="#805500" /></View>
        </MemberHero>
        <View style={styles.rewards}>
          <View style={styles.sectionHead}>
            <MemberSectionTitle>Available rewards</MemberSectionTitle>
            <Pressable accessibilityRole="link" accessibilityLabel="See all rewards" onPress={browse} hitSlop={8}>
              <Text style={[styles.link, { color: palette.link }]}>See all</Text>
            </Pressable>
          </View>
          {loading && !data && <MemberSkeleton label="Loading rewards" />}
          {error && <MemberRow title="Couldn’t load rewards" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
          {data?.length === 0 && <MemberRow title="No rewards available" description="Check back for new rewards." icon="gift-outline" />}
          <View style={styles.cards}>
            {previewRows.map((row, rowIndex) => (
              <View key={row[0]?.id ?? rowIndex} style={styles.cardRow}>
                {row.map((reward) => {
                  const remaining = reward.stock_quantity == null ? null : Math.max(0, reward.stock_quantity - reward.current_stock_used);
                  const stock = remaining !== null && remaining <= 5 ? (remaining === 0 ? ' · Out of stock' : ` · ${remaining} left`) : '';
                  const details = `${reward.points_required.toLocaleString()} ${reward.points_required === 1 ? 'point' : 'points'}${stock}`;
                  return (
                    <Pressable key={reward.id} accessibilityRole="button" accessibilityLabel={reward.title} accessibilityHint={details}
                      onPress={() => router.push({ pathname: '/student/rewards/catalog', params: { spotlight: reward.id } })}
                      style={({ pressed }) => [styles.rewardCard, { backgroundColor: palette.field, opacity: pressed ? 0.75 : 1 }]}>
                      {reward.image_url ? <Image source={reward.image_url} contentFit="cover" style={styles.cardImage} /> :
                        <Ionicons name="gift-outline" size={46} color={palette.link} />}
                      <Text numberOfLines={2} style={[styles.cardTitle, { color: palette.text }]}>{reward.title}</Text>
                      <Text style={[styles.cardDetails, { color: palette.link }]}>{details}</Text>
                    </Pressable>
                  );
                })}
                {row.length === 1 && <View style={styles.cardSpacer} />}
              </View>
            ))}
          </View>
          {!!data?.length && (
            <View style={styles.browseMore}>
              <BeaconButton label="Browse more" onPress={browse} />
            </View>
          )}
        </View>
      </ScrollView>
      </WebPullToRefresh>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24, gap: 24 },
  balance: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 24, padding: 18, minHeight: 156 },
  balanceCopy: { flex: 1, gap: 5 },
  balanceLabel: { ...memberType.label, color: '#FFFFFF', fontSize: 13 },
  points: { fontFamily: 'PlusJakartaSans_500Medium', fontSize: 58, color: '#FFFFFF', includeFontPadding: false },
  unit: { fontFamily: 'Inter_500Medium', fontSize: 19, color: '#E1F3E8' },
  rewardIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFF0C4', alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rewards: { gap: 12 },
  cards: { gap: 12 },
  cardRow: { flexDirection: 'row', gap: 12 },
  rewardCard: { flex: 1, aspectRatio: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  cardSpacer: { flex: 1 },
  browseMore: { marginTop: 4 },
  cardImage: { width: 54, height: 54, borderRadius: 10 },
  cardTitle: { ...memberType.heading, fontSize: 14, textAlign: 'center' },
  cardDetails: { ...memberType.label, fontSize: 12, textAlign: 'center' },
  actionButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  link: { ...memberType.label, fontSize: 13 },
});

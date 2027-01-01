import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useBeaconColors } from '@/components/beacon/beacon-controls';
import { BeaconIcon } from '@/components/beacon/beacon-icons';
import { MemberBody, MemberEmpty, MemberModal, MemberPage, MemberSectionTitle, memberPageStyles, useMemberPalette } from '@/components/beacon/member-page';
import { MemberRow, memberType } from '@/components/beacon/member-ui';
import { MemberSkeleton } from '@/components/beacon/member-skeleton';
import { RewardClaimView } from '@/components/beacon/reward-claim-view';
import { ConfettiOverlay } from '@/components/ui/confetti-overlay';
import { SlideToConfirm } from '@/components/ui/slide-to-confirm';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';
import { getRewardClaimCode } from '@/utils/reward-claim-code';
import type { Database } from '@/types/database';

type Reward = Database['public']['Tables']['prizes']['Row'];
type Claim = Database['public']['Tables']['redemptions']['Row'];
type RedeemResult = Database['public']['Functions']['rpc_redeem_prize']['Returns'];
type CatalogTab = 'available' | 'claimed';

const catalogTabs: readonly [CatalogTab, string][] = [
  ['available', 'Available'],
  ['claimed', 'Claimed'],
];

export function MemberRewardCatalog({ overview = false }: { overview?: boolean }) {
  const palette = useMemberPalette();
  const beaconColors = useBeaconColors();
  const router = useRouter();
  const { spotlight, tab } = useLocalSearchParams<{ spotlight?: string; tab?: string }>();
  const { profile, refreshProfile } = useAuth();
  const profileId = profile?.id;
  const { showError } = useToast();
  const [activeTab, setActiveTab] = useState<CatalogTab>(tab === 'claimed' ? 'claimed' : 'available');
  const [lastTabParam, setLastTabParam] = useState(tab);
  if (tab !== lastTabParam) {
    setLastTabParam(tab);
    if (tab === 'claimed' || tab === 'available') {
      setActiveTab(tab);
    }
  }
  const [reward, setReward] = useState<Reward | null>(null);
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [claim, setClaim] = useState<{ reward: Reward; code: string | null } | null>(null);
  const inFlight = useRef(false);
  const balance = profile?.points_balance ?? 0;
  const needed = reward ? Math.max(0, reward.points_required - balance) : 0;
  const soldOut = !!reward && reward.stock_quantity !== null && reward.current_stock_used >= reward.stock_quantity;
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/rewards');
  const openClaims = () => {
    setClaim(null);
    setSelectedClaim(null);
    setActiveTab('claimed');
  };

  const load = useCallback(async (signal: AbortSignal) => {
    const [prizesRes, claimsRes] = await Promise.all([
      supabase.from('prizes').select('*').order('points_required', { ascending: true }).abortSignal(signal),
      profileId
        ? supabase.from('redemptions').select('*').eq('student_id', profileId).order('redeemed_at', { ascending: false }).abortSignal(signal)
        : Promise.resolve({ data: [] as Claim[], error: null }),
    ]);
    if (prizesRes.error) throw prizesRes.error;
    if (claimsRes.error) throw claimsRes.error;
    const allRewards = prizesRes.data as Reward[];
    const available = allRewards.filter((item) => item.is_active && !item.is_deleted &&
      (!item.expires_at || Date.parse(item.expires_at) > Date.now()));
    const rewardLookup = Object.fromEntries(allRewards.map((item) => [item.id, item]));
    return {
      available,
      claims: (claimsRes.data ?? []) as Claim[],
      rewardLookup,
    };
  }, [profileId]);
  const { data, error, loading, refresh } = useMemberData(load);
  const refreshCatalog = useCallback(async () => { await Promise.allSettled([refreshProfile(), refresh()]); }, [refreshProfile, refresh]);

  useEffect(() => {
    if (!spotlight || !data) return;
    const frame = requestAnimationFrame(() => {
      const match = data.available.find((item) => item.id === spotlight);
      if (match) {
        setActiveTab('available');
        setReward(match);
      }
      router.setParams({ spotlight: undefined });
    });
    return () => cancelAnimationFrame(frame);
  }, [spotlight, data, router]);

  function closeDetails() {
    if (inFlight.current) return;
    setReward(null);
  }

  async function redeem() {
    if (inFlight.current || !reward || needed > 0 || soldOut) return;
    inFlight.current = true;
    setRedeeming(true);
    try {
      const { data, error } = await supabase.rpc('rpc_redeem_prize', { p_prize_id: reward.id } as never);
      if (error) throw error;
      const result = data as RedeemResult | null;
      if (result?.success === false) throw new Error('The reward could not be redeemed.');
      setReward(null);
      setClaim({ reward, code: result?.redemption_id ? getRewardClaimCode(result.redemption_id) : null });
      setCelebrate(true);
      Promise.allSettled([refreshProfile(), refresh()]);
    } catch (cause) {
      showError('Redemption failed', cause && typeof cause === 'object' && 'message' in cause ? String(cause.message) : 'Please try again.');
    } finally {
      inFlight.current = false;
      setRedeeming(false);
    }
  }

  const claimSections = [
    { title: 'Unfulfilled', claims: data?.claims.filter((entry) => entry.status !== 'fulfilled') },
    { title: 'Fulfilled', claims: data?.claims.filter((entry) => entry.status === 'fulfilled') },
  ];

  const modalVisible = !!reward || !!claim || !!selectedClaim;
  const closeModal = () => {
    if (claim) setClaim(null);
    else if (selectedClaim) setSelectedClaim(null);
    else closeDetails();
  };

  return (
    <>
      <MemberPage title="Rewards" onBack={back} tabbed showBack={!overview} onRefresh={refreshCatalog} refreshing={loading && !!data}>
        <MemberBody>{activeTab === 'available' ? 'Redeem your points for available rewards.' : 'Track rewards you have redeemed.'}</MemberBody>
        <View style={styles.tabs}>
          {catalogTabs.map(([id, label]) => {
            const selected = id === activeTab;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                style={[styles.chip, { backgroundColor: selected ? palette.soft : palette.field }]}
                onPress={() => setActiveTab(id)}
              >
                <Text style={[styles.chipLabel, { color: selected ? palette.link : palette.muted }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {activeTab === 'available' ? (
          <>
            <View style={[memberPageStyles.card, { backgroundColor: palette.soft }]}>
              <Text style={[memberType.label, { color: palette.link, fontSize: 13 }]}>Available points</Text>
              <Text style={[styles.value, { color: palette.link }]}>{balance.toLocaleString()} pts</Text>
            </View>
            {loading && !data && <MemberSkeleton kind="rows" label="Loading rewards" />}
            {error && <MemberRow title="Couldn’t load rewards" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
            {data?.available.length === 0 && <MemberEmpty title="No rewards available" description="Check back for new rewards." icon="ribbon-outline" />}
            {!!data?.available.length && (
              <View style={memberPageStyles.section}>
                <MemberSectionTitle>Available rewards</MemberSectionTitle>
                {data.available.map((item) => {
                  const remaining = item.stock_quantity == null ? null : Math.max(0, item.stock_quantity - item.current_stock_used);
                  return <MemberRow key={item.id} title={item.title} icon="ribbon-outline" imageUrl={item.image_url}
                    description={`${item.points_required.toLocaleString()} points${remaining !== null && remaining <= 5 ? ` · ${remaining ? `${remaining} left` : 'Out of stock'}` : ''}`}
                    onPress={() => setReward(item)} />;
                })}
              </View>
            )}
          </>
        ) : (
          <>
            {loading && !data && <MemberSkeleton kind="rows" label="Loading claimed rewards" />}
            {error && <MemberRow title="Couldn’t load claims" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
            {data?.claims.length === 0 && <MemberEmpty title="No claimed rewards yet" description="Rewards you redeem will appear here." icon="receipt-outline" />}
            {claimSections.map(({ title, claims }) => claims?.length ? (
              <View key={title} style={memberPageStyles.section}>
                <MemberSectionTitle>{title}</MemberSectionTitle>
                {claims.map((entry) => (
                  <MemberRow
                    key={entry.id}
                    title={data?.rewardLookup[entry.prize_id]?.title ?? 'Reward'}
                    description={`${entry.points_spent.toLocaleString()} points · ${entry.status === 'fulfilled' ? 'Fulfilled' : 'Unfulfilled'}`}
                    imageUrl={data?.rewardLookup[entry.prize_id]?.image_url}
                    icon={entry.status === 'fulfilled' ? 'checkmark-outline' : 'ribbon-outline'}
                    onPress={() => setSelectedClaim(entry)}
                  />
                ))}
              </View>
            ) : null)}
          </>
        )}
      </MemberPage>

      <MemberModal visible={modalVisible} onClose={closeModal}>
        {claim ? (
          <>
            <RewardClaimView title={claim.reward.title} points={claim.reward.points_required} code={claim.code}
              onBack={() => setClaim(null)} onClaims={openClaims} />
            <ConfettiOverlay visible={celebrate} onFinish={() => setCelebrate(false)} inline />
          </>
        ) : selectedClaim ? (
          <RewardClaimView
            title={data?.rewardLookup[selectedClaim.prize_id]?.title ?? 'Reward'}
            points={selectedClaim.points_spent}
            code={getRewardClaimCode(selectedClaim.id)}
            fulfilled={selectedClaim.status === 'fulfilled'}
            onBack={() => setSelectedClaim(null)}
          />
        ) : reward && (
          <MemberPage
            title="Reward details"
            onBack={closeDetails}
            footer={
              <SlideToConfirm
                key={reward.id}
                onConfirm={redeem}
                loading={redeeming}
                disabled={soldOut || needed > 0}
                text={`Slide to redeem · ${reward.points_required.toLocaleString()} pts`}
                disabledText={soldOut ? 'Out of stock' : 'Insufficient points'}
                confirmedText="Redeeming..."
                primaryColor={beaconColors.primary}
                textColor={beaconColors.onPrimary}
                knobBackgroundColor={beaconColors.onPrimary}
                borderColor={palette.border}
                disabledBackgroundColor={palette.field}
                disabledTextColor={palette.muted}
              />
            }
          >
            <View style={[memberPageStyles.card, styles.detailHero, { backgroundColor: palette.soft }]}>
              {reward.image_url ? <Image source={{ uri: reward.image_url }} style={styles.rewardImage} /> : (
                <BeaconIcon name="ribbon" size={34} tint={palette.text} />
              )}
              <Text style={[styles.value, { color: palette.link, textAlign: 'center' }]}>{reward.title}</Text>
              <Text style={{ color: palette.link, fontSize: 16 }}>{reward.points_required.toLocaleString()} points</Text>
            </View>
            <View style={memberPageStyles.section}>
              <MemberSectionTitle>About this reward</MemberSectionTitle>
              <MemberBody>{reward.description || 'Show the verification code to your youth leader to receive this reward.'}</MemberBody>
            </View>
            <View style={[memberPageStyles.card, { backgroundColor: palette.field, borderRadius: 16 }]}>
              <Text style={[memberType.label, { color: palette.muted, fontSize: 13 }]}>Available points</Text>
              <Text style={[styles.value, { color: palette.text }]}>{balance.toLocaleString()} pts</Text>
              {needed > 0 && <View accessibilityRole="progressbar" accessibilityLabel="Progress toward reward"
                accessibilityValue={{ now: Math.max(0, balance), min: 0, max: reward.points_required }}
                style={{ height: 4, backgroundColor: palette.border, borderRadius: 2 }}>
                <View style={{ width: `${Math.max(0, balance / reward.points_required) * 100}%`, height: 4, backgroundColor: palette.link, borderRadius: 2 }} />
              </View>}
            </View>
            {needed > 0 && <Text style={{ color: palette.isDark ? '#FFB4AB' : '#A82732', fontSize: 15 }}>You need {needed.toLocaleString()} more points.</Text>}
          </MemberPage>
        )}
      </MemberModal>
    </>
  );
}

export default MemberRewardCatalog;

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 40, borderRadius: 22, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  chipLabel: { ...memberType.button, fontSize: 13 },
  value: { ...memberType.title, fontSize: 29 },
  detailHero: { minHeight: 190, alignItems: 'center', justifyContent: 'center', gap: 14 },
  rewardImage: { width: 72, height: 72, borderRadius: 10, resizeMode: 'contain' },
});

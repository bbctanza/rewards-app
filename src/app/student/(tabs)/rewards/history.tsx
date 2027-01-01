import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { MemberBody, MemberEmpty, MemberModal, MemberPage, MemberSectionTitle, memberPageStyles } from '@/components/beacon/member-page';
import { MemberRow } from '@/components/beacon/member-ui';
import { MemberSkeleton } from '@/components/beacon/member-skeleton';
import { RewardClaimView } from '@/components/beacon/reward-claim-view';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { supabase } from '@/lib/supabase';
import { getRewardClaimCode } from '@/utils/reward-claim-code';
import type { Database } from '@/types/database';

type Claim = Database['public']['Tables']['redemptions']['Row'];
type Reward = Pick<Database['public']['Tables']['prizes']['Row'], 'id' | 'title' | 'image_url'>;

export default function MemberClaimsScreen() {
  const router = useRouter();
  const profileId = useAuth().profile?.id;
  const [selected, setSelected] = useState<Claim | null>(null);
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/rewards/catalog');
  const load = useCallback(async (signal: AbortSignal) => {
    if (!profileId) throw new Error('Member unavailable');
    const [redemptions, catalog] = await Promise.all([
      supabase.from('redemptions').select('*').eq('student_id', profileId).order('redeemed_at', { ascending: false }).abortSignal(signal),
      supabase.from('prizes').select('id, title, image_url').abortSignal(signal),
    ]);
    if (redemptions.error) throw redemptions.error;
    return {
      claims: redemptions.data as Claim[],
      rewards: Object.fromEntries(((catalog.data ?? []) as Reward[]).map((reward) => [reward.id, reward])),
    };
  }, [profileId]);
  const { data, loading, error, refresh } = useMemberData(load);
  const close = () => setSelected(null);
  const sections = [
    { title: 'Unfulfilled', claims: data?.claims.filter((claim) => claim.status !== 'fulfilled') },
    { title: 'Fulfilled', claims: data?.claims.filter((claim) => claim.status === 'fulfilled') },
  ];

  return (
    <>
      <MemberPage title="My claims" onBack={back} onRefresh={refresh} refreshing={loading && !!data}>
        <MemberBody>Track rewards you have redeemed.</MemberBody>
        {loading && !data && <MemberSkeleton kind="rows" label="Loading claims" />}
        {error && <MemberRow title="Couldn’t load claims" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
        {data?.claims.length === 0 && <MemberEmpty title="No claims yet" description="Rewards you redeem will appear here." icon="receipt-outline" />}
        {sections.map(({ title, claims }) => claims?.length ? (
          <View key={title} style={memberPageStyles.section}>
            <MemberSectionTitle>{title}</MemberSectionTitle>
            {claims.map((claim) => (
              <MemberRow key={claim.id} title={data?.rewards[claim.prize_id]?.title ?? 'Reward'}
                description={`${claim.points_spent.toLocaleString()} points · ${claim.status === 'fulfilled' ? 'Fulfilled' : 'Unfulfilled'}`}
                imageUrl={data?.rewards[claim.prize_id]?.image_url} icon={claim.status === 'fulfilled' ? 'checkmark-outline' : 'ribbon-outline'}
                onPress={() => setSelected(claim)} />
            ))}
          </View>
        ) : null)}
      </MemberPage>
      <MemberModal visible={!!selected} onClose={close}>
        {selected && <RewardClaimView title={data?.rewards[selected.prize_id]?.title ?? 'Reward'} points={selected.points_spent}
          code={getRewardClaimCode(selected.id)} fulfilled={selected.status === 'fulfilled'} onBack={close} />}
      </MemberModal>
    </>
  );
}

import { useCallback, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import { BeaconButton, BeaconLink } from '@/components/beacon/beacon-controls';
import { MemberBody, MemberEmpty, MemberModal, MemberPage, MemberSectionTitle, memberPageStyles } from '@/components/beacon/member-page';
import { MemberHero, MemberRow, memberType } from '@/components/beacon/member-ui';
import { MemberSkeleton } from '@/components/beacon/member-skeleton';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

type HistoryItem = Database['public']['Tables']['proof_submissions']['Row'] & { quest: { title: string; points_reward: number } | null };
function label(item: HistoryItem) {
  return item.status === 'approved' ? 'Completed' : item.status === 'pending' ? 'Awaiting review' : 'Needs attention';
}

export default function CompletedQuestsScreen() {
  const router = useRouter();
  const { all: showAll } = useLocalSearchParams<{ all?: string }>();
  const profileId = useAuth().profile?.id;
  const [all, setAll] = useState(showAll === '1');
  const [selected, setSelected] = useState<HistoryItem | null>(null);
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/quests');
  const close = () => setSelected(null);
  const load = useCallback(async (signal: AbortSignal): Promise<HistoryItem[]> => {
    if (!profileId) throw new Error('Member unavailable');
    const { data, error } = await supabase.from('proof_submissions').select('*, quest:quests(title, points_reward)')
      .eq('student_id', profileId).order('created_at', { ascending: false }).abortSignal(signal);
    if (error) throw error;
    return data as HistoryItem[];
  }, [profileId]);
  const { data, loading, error, refresh } = useMemberData(load);
  const rows = all ? data ?? [] : (data ?? []).filter((item) => item.status === 'approved');
  return (
    <>
      <MemberPage title={all ? 'Quest history' : 'Completed quests'} onBack={back} onRefresh={refresh} refreshing={loading && !!data}>
        <View style={{ alignSelf: 'flex-start' }}><BeaconLink label={all ? 'Completed only' : 'All submissions'} onPress={() => setAll(!all)} /></View>
        {loading && !data && <MemberSkeleton kind="rows" label="Loading submissions" />}
        {error && <MemberRow title="Couldn’t load submissions" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
        {!loading && !error && rows.length === 0 && <MemberEmpty title={all ? 'No submissions yet' : 'No completed quests yet'}
          description="Your activity will appear here." icon="book-outline" />}
        <View style={memberPageStyles.section}>
          {rows.map((item) => (
            <MemberRow key={item.id} title={item.quest?.title ?? 'Quest submission'} description={label(item)}
              icon={item.status === 'approved' ? 'checkmark-outline' : 'book-outline'} onPress={() => setSelected(item)} />
          ))}
        </View>
      </MemberPage>
      <MemberModal visible={!!selected} onClose={close}>
        {selected && <MemberPage title="Submission status" onBack={close} footer={<BeaconButton label="Back to quests" onPress={close} />}>
          <MemberHero home style={styles.hero}>
            <Text style={styles.status}>{label(selected)}</Text>
            <Text style={styles.subtitle}>{selected.quest?.title ?? 'Quest submission'}</Text>
          </MemberHero>
          <MemberSectionTitle>Activity details</MemberSectionTitle>
          <MemberBody>{new Date(selected.created_at).toLocaleDateString()}</MemberBody>
          {!!selected.proof_text && <MemberBody>{selected.proof_text}</MemberBody>}
          {!!selected.proof_image_url && <Image source={{ uri: selected.proof_image_url }} style={{ width: '100%', height: 180, borderRadius: 10 }} />}
          {!!selected.reviewer_note && <MemberBody>{selected.reviewer_note}</MemberBody>}
        </MemberPage>}
      </MemberModal>
    </>
  );
}
const styles = StyleSheet.create({
  hero: { minHeight: 152, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  status: { ...memberType.title, color: '#FFFFFF', fontSize: 25 },
  subtitle: { ...memberType.label, color: '#E1F3E8', fontSize: 15 },
});

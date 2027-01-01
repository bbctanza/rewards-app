import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { BeaconButton, BeaconField } from '@/components/beacon/beacon-controls';
import { MemberBody, MemberEmpty, MemberModal, MemberPage, MemberSectionTitle, memberPageStyles, useMemberPalette } from '@/components/beacon/member-page';
import { MemberRow, memberType } from '@/components/beacon/member-ui';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

type Entry = Database['public']['Tables']['audit_logs']['Row'];
const labels: Record<Entry['action'], string> = {
  staff_grant: 'Points granted', quest_approved: 'Quest approved', quest_claimed: 'Quest completed',
  quest_rejected: 'Quest needs attention', prize_redeemed: 'Reward redeemed', points_revoked: 'Points deducted',
};
const filters = [['all', 'All activity'], ['earned', 'Points earned'], ['deducted', 'Points deducted']] as const;

export default function MemberPointsHistory() {
  const router = useRouter();
  const palette = useMemberPalette();
  const { profile } = useAuth();
  const profileId = profile?.id;
  const [selected, setSelected] = useState<Entry | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<(typeof filters)[number][0]>('all');
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/journey');
  const close = () => setSelected(null);
  const load = useCallback(async (signal: AbortSignal): Promise<Entry[]> => {
    if (!profileId) throw new Error('Member unavailable');
    const { data, error } = await supabase.from('audit_logs').select('*').eq('recipient_id', profileId)
      .order('created_at', { ascending: false }).abortSignal(signal);
    if (error) throw error;
    return data;
  }, [profileId]);
  const { data, error, loading, refresh } = useMemberData(load);
  const query = search.trim().toLowerCase();
  const rows = (data ?? []).filter((entry) => {
    if (filter === 'earned' && entry.points_delta <= 0) return false;
    if (filter === 'deducted' && entry.points_delta >= 0) return false;
    return !query || [entry.reason, labels[entry.action], String(entry.points_delta)].some((value) => value?.toLowerCase().includes(query));
  });

  return (
    <>
      <MemberPage title="Points history" onBack={back}>
        <View style={[memberPageStyles.card, { backgroundColor: palette.soft, minHeight: 118 }]}>
          <Text style={[memberType.label, { color: palette.link, fontSize: 13 }]}>Available balance</Text>
          <Text style={[styles.balance, { color: palette.link }]}>{(profile?.points_balance ?? 0).toLocaleString()} pts</Text>
        </View>
        <View style={styles.heading}>
          <MemberSectionTitle>Recent activity</MemberSectionTitle>
          <Pressable accessibilityRole="button" accessibilityLabel="Filter activity" accessibilityState={{ expanded: showFilters }}
            onPress={() => setShowFilters(!showFilters)} hitSlop={8}>
            <Text style={[memberType.label, { color: palette.link }]}>{showFilters ? 'Hide filters' : 'Filter'}</Text>
          </Pressable>
        </View>
        {showFilters && (
          <View style={memberPageStyles.section}>
            <BeaconField label="Search activity" value={search} onChangeText={setSearch} />
            <View style={styles.filters}>
              {filters.map(([id, label]) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={label}
                accessibilityState={{ selected: id === filter }} onPress={() => setFilter(id)}
                style={[styles.filter, { backgroundColor: id === filter ? palette.soft : palette.field }]}>
                <Text style={[memberType.button, { color: palette.link, fontSize: 12 }]}>{label}</Text>
              </Pressable>)}
            </View>
            <BeaconButton label="Performance details" variant="soft" onPress={() => router.push('/student/profile/performance')} />
          </View>
        )}
        {loading && !data && <ActivityIndicator color={palette.link} />}
        {error && <MemberRow title="Couldn’t load activity" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
        {!loading && !error && rows.length === 0 && <MemberEmpty title={search || filter !== 'all' ? 'No matching activity' : 'No transactions yet'}
          description="Points earned or spent will appear here." icon="time-outline" />}
        <View style={memberPageStyles.section}>
          {rows.map((item) => <MemberRow key={item.id} title={item.reason || labels[item.action] || 'Points activity'}
            description={`${labels[item.action] ?? 'Points activity'} · ${item.points_delta > 0 ? '+' : ''}${item.points_delta} pts`}
            icon={item.points_delta < 0 ? 'ribbon-outline' : 'checkmark-outline'} onPress={() => setSelected(item)} />)}
        </View>
      </MemberPage>
      <MemberModal visible={!!selected} onClose={close}>
        {selected && <MemberPage title="Activity details" onBack={close} footer={<BeaconButton label="Done" onPress={close} />}>
          <MemberSectionTitle>{selected.reason || labels[selected.action]}</MemberSectionTitle>
          <MemberBody>{labels[selected.action]} · {selected.points_delta > 0 ? '+' : ''}{selected.points_delta} pts</MemberBody>
          <MemberBody>{new Date(selected.created_at).toLocaleString()}</MemberBody>
        </MemberPage>}
      </MemberModal>
    </>
  );
}
const styles = StyleSheet.create({
  balance: { ...memberType.title, fontSize: 29, marginTop: 8 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
});

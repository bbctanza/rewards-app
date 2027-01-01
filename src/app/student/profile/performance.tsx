import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { MemberPage, MemberSectionTitle, memberPageStyles, useMemberPalette } from '@/components/beacon/member-page';
import { MemberHero, MemberRow, memberType } from '@/components/beacon/member-ui';
import { useAuth } from '@/context/AuthContext';
import { useMemberData } from '@/hooks/use-member-data';
import { supabase } from '@/lib/supabase';

export default function MemberPerformanceScreen() {
  const router = useRouter();
  const palette = useMemberPalette();
  const profileId = useAuth().profile?.id;
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/journey');
  const load = useCallback(async (signal: AbortSignal) => {
    if (!profileId) throw new Error('Member unavailable');
    const [submissions, entries] = await Promise.all([
      supabase.from('proof_submissions').select('status').eq('student_id', profileId).abortSignal(signal),
      supabase.from('audit_logs').select('points_delta').eq('recipient_id', profileId).abortSignal(signal),
    ]);
    if (submissions.error || entries.error) throw new Error('Couldn’t load performance');
    const statuses = submissions.data as { status: string }[];
    const points = (entries.data as { points_delta: number }[]).map((entry) => entry.points_delta);
    const approved = statuses.filter(({ status }) => status === 'approved').length;
    return {
      earned: points.reduce((total, amount) => total + Math.max(amount, 0), 0),
      spent: points.reduce((total, amount) => total + Math.max(-amount, 0), 0),
      approved,
      pending: statuses.filter(({ status }) => status === 'pending').length,
      rate: statuses.length ? Math.round(approved / statuses.length * 100) : 0,
    };
  }, [profileId]);
  const { data, loading, error, refresh } = useMemberData(load);

  return (
    <MemberPage title="Performance details" onBack={back}>
      {loading && !data && <ActivityIndicator color={palette.link} />}
      {error && <MemberRow title="Couldn’t load performance" description="Tap to try again." icon="refresh-outline" onPress={refresh} />}
      {data && (
        <>
          <MemberHero home style={{ borderRadius: 24 }}>
            <Text style={styles.title}>Points earned</Text>
            <Text style={styles.number}>{data.earned.toLocaleString()} pts</Text>
          </MemberHero>
          <MemberSectionTitle>Participation</MemberSectionTitle>
          <View style={memberPageStyles.section}>
            <MemberRow title={`${data.approved} completed`} description={`${data.pending} in review`} icon="calendar-outline" />
            <MemberRow title={`${data.rate}% approval rate`} icon="stats-chart-outline" />
            <MemberRow title={`${data.spent.toLocaleString()} pts deducted`} icon="ribbon-outline" />
          </View>
        </>
      )}
    </MemberPage>
  );
}
const styles = StyleSheet.create({
  title: { ...memberType.label, color: '#E1F3E8' },
  number: { ...memberType.title, fontSize: 32, color: '#FFFFFF' },
});

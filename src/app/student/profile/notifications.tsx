import { useRouter } from 'expo-router';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { MemberBody, MemberPage, MemberSectionTitle, useMemberPalette } from '@/components/beacon/member-page';
import { memberType } from '@/components/beacon/member-ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { useMemberNotificationPreferences } from '@/hooks/use-member-notification-preferences';

const fields = [
  ['quests', 'New quests', 'When an activity is published'],
  ['submissions', 'Submission updates', 'When a quest is submitted or reviewed'],
  ['rewards', 'Reward updates', 'When a claim is fulfilled'],
] as const;

export default function MemberNotificationSettings() {
  const router = useRouter();
  const palette = useMemberPalette();
  const profileId = useAuth().profile?.id;
  const { showError } = useToast();
  const { preferences, loading, saving, setPreference } = useMemberNotificationPreferences(profileId);
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/profile');
  return (
    <MemberPage title="Notifications" onBack={back}>
      <MemberBody>Choose which updates appear in Beacon on this device.</MemberBody>
      <MemberSectionTitle>Preferences</MemberSectionTitle>
      <View>
        <View style={styles.row}>
          <View style={styles.copy}>
            <Text style={[styles.label, { color: palette.text }]}>Push notifications</Text>
            <Text style={[styles.subtitle, { color: palette.muted }]}>Device alerts aren’t available yet</Text>
          </View>
          <Switch accessibilityLabel="Push notifications" disabled value={false} />
        </View>
        {fields.map(([key, label, description]) => (
          <View key={key} style={styles.row}>
            <View style={styles.copy}>
              <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
              <Text style={[styles.subtitle, { color: palette.muted }]}>{description}</Text>
            </View>
            <Switch accessibilityLabel={label} value={preferences[key]} disabled={loading || saving}
              onValueChange={(value) => setPreference(key, value).catch(() => showError('Couldn’t save preference', 'Please try again.'))}
              trackColor={{ false: palette.border, true: palette.link }} thumbColor="#FFFFFF" />
          </View>
        ))}
      </View>
    </MemberPage>
  );
}
const styles = StyleSheet.create({
  row: { minHeight: 84, flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: 14 },
  copy: { flex: 1, gap: 4 },
  label: { ...memberType.heading, fontSize: 18 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 },
});

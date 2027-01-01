import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MemberBody, MemberPage, MemberSectionTitle, useMemberPalette, memberPageStyles } from '@/components/beacon/member-page';
import { memberType } from '@/components/beacon/member-ui';
import { useAuth } from '@/context/AuthContext';

export default function MemberSecurityScreen() {
  const router = useRouter();
  const palette = useMemberPalette();
  const { user } = useAuth();
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/profile');
  const providers = [
    { name: 'Google account', provider: 'google', icon: 'logo-google' },
    { name: 'Apple ID', provider: 'apple', icon: 'logo-apple' },
  ] as const;

  return (
    <MemberPage title="Security" onBack={back}>
      <View style={memberPageStyles.section}>
        <MemberSectionTitle>Account credentials</MemberSectionTitle>
        <View style={[styles.email, { backgroundColor: palette.field }]}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[memberType.label, { color: palette.text }]}>Email address</Text>
            <Text selectable style={{ color: palette.muted }}>{user?.email ?? 'No email address'}</Text>
          </View>
          <Text style={[styles.status, { color: palette.link }]}>{user?.email_confirmed_at ? 'Verified' : 'Unverified'}</Text>
        </View>
        <View style={[styles.group, { borderColor: palette.border }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Change password" onPress={() => router.push('/student/profile/change-password')} style={styles.row}>
            <Ionicons name="key-outline" size={22} color={palette.link} />
            <Text style={[styles.rowText, { color: palette.text }]}>Change password</Text>
            <Ionicons name="chevron-forward" size={16} color={palette.muted} />
          </Pressable>
          <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
            <Ionicons name="shield-outline" size={22} color={palette.link} />
            <Text style={[styles.rowText, { color: palette.text }]}>Two-factor authentication</Text>
            <Text style={[styles.status, { color: palette.muted }]}>Unavailable</Text>
          </View>
        </View>
      </View>
      <View style={memberPageStyles.section}>
        <MemberSectionTitle>Linked sign-in methods</MemberSectionTitle>
        <View style={[styles.group, { borderColor: palette.border }]}>
          {providers.map(({ name, provider, icon }, index) => (
            <View key={provider} style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
              <Ionicons name={icon} size={20} color={palette.link} />
              <Text style={[styles.rowText, { color: palette.text }]}>{name}</Text>
              <Text style={[styles.status, { color: palette.muted }]}>{user?.identities?.some((identity) => identity.provider === provider) ? 'Linked' : 'Not linked'}</Text>
            </View>
          ))}
        </View>
      </View>
      <MemberBody>Keep your account secure by choosing a password you only use for Beacon.</MemberBody>
    </MemberPage>
  );
}

const styles = StyleSheet.create({
  email: { minHeight: 72, borderRadius: 16, padding: 16, alignItems: 'center', flexDirection: 'row', gap: 8 },
  group: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 16 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 15 },
  status: { ...memberType.label, fontSize: 12 },
});

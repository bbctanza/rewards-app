import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { MemberModal, MemberPage, memberPageStyles, useMemberPalette } from '@/components/beacon/member-page';
import { memberType } from '@/components/beacon/member-ui';
import { useAuth } from '@/context/AuthContext';

export function MemberPass({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { profile } = useAuth();
  const palette = useMemberPalette();
  if (!profile?.id || profile.role !== 'user') return null;

  return (
    <MemberModal visible={visible} onClose={onClose}>
      <MemberPage title="Member pass" onBack={onClose} footer={<BeaconButton label="Done" onPress={onClose} />}>
        <View style={[memberPageStyles.card, styles.summary]}>
          <Text style={styles.passLabel}>MEMBER PASS</Text>
          <Text style={styles.name}>{profile.display_name}</Text>
          <Text style={styles.ministry}>Young Ambassadors of Heaven</Text>
        </View>
        <View accessibilityLabel="Membership QR code" style={[styles.code, { backgroundColor: palette.field }]}>
          <View style={styles.scan}>
            <QRCode
              value={JSON.stringify({ id: profile.id, name: profile.display_name, role: profile.role, type: 'rewards_user_id' })}
              size={190} quietZone={12} color="#082C22" backgroundColor="#FFFFFF"
            />
          </View>
        </View>
        <Text style={[styles.instructions, { color: palette.muted }]}>
          Show this code to a youth leader to verify your membership and receive points.
        </Text>
      </MemberPage>
    </MemberModal>
  );
}

const styles = StyleSheet.create({
  summary: { backgroundColor: '#084530', minHeight: 116 },
  passLabel: { ...memberType.label, color: '#B8E5C9', fontSize: 12 },
  name: { ...memberType.heading, color: '#FFFFFF', fontSize: 23 },
  ministry: { fontFamily: 'Inter_400Regular', color: '#D6F0DE', fontSize: 13 },
  code: { width: '86%', maxWidth: 288, alignSelf: 'center', borderRadius: 24, minHeight: 288, padding: 15, alignItems: 'center', justifyContent: 'center' },
  scan: { backgroundColor: '#FFFFFF', borderRadius: 8, overflow: 'hidden' },
  instructions: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 21, textAlign: 'center' },
});

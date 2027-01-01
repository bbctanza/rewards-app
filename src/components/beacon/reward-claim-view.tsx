import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { MemberBody, MemberPage, MemberSectionTitle, memberPageStyles, useMemberPalette } from '@/components/beacon/member-page';
import { memberType } from '@/components/beacon/member-ui';

export function RewardClaimView({ title, points, code, fulfilled = false, onBack, onClaims }: {
  title: string;
  points: number;
  code?: string | null;
  fulfilled?: boolean;
  onBack: () => void;
  onClaims?: () => void;
}) {
  const palette = useMemberPalette();
  return (
    <MemberPage title="Reward claim" onBack={onBack} footer={
      <>
        {onClaims && <BeaconButton label="My claims" variant="soft" onPress={onClaims} />}
        <BeaconButton label={fulfilled ? 'Back to claims' : 'Done'} onPress={onBack} />
      </>
    }>
      <View style={[memberPageStyles.card, { backgroundColor: fulfilled ? palette.field : palette.soft, minHeight: 126 }]}>
        <Text style={[styles.label, { color: palette.link }]}>{fulfilled ? 'Fulfilled' : 'UNFULFILLED CLAIM'}</Text>
        <Text style={[styles.title, { color: fulfilled ? palette.text : palette.link }]}>{title}</Text>
        <Text style={[styles.label, { color: fulfilled ? palette.muted : palette.link }]}>{points.toLocaleString()} points spent</Text>
      </View>
      {fulfilled ? (
        <View style={memberPageStyles.section}>
          <MemberSectionTitle>Verification complete</MemberSectionTitle>
          <MemberBody>This reward was fulfilled by your youth leader. Its verification code can no longer be used.</MemberBody>
        </View>
      ) : code ? (
        <>
          <View style={[styles.scan, { backgroundColor: palette.field }]}>
            <View style={styles.qr}><QRCode value={`RWD-${code}`} size={148} quietZone={12} backgroundColor="#FFFFFF" color="#082C22" /></View>
            <Text selectable style={[styles.code, { color: palette.link }]}>RWD-{code}</Text>
          </View>
          <Text style={[styles.instructions, { color: palette.muted }]}>Show this code to a youth leader to fulfill your reward.</Text>
        </>
      ) : <MemberBody>Your claim was recorded. Find its verification code in My claims.</MemberBody>}
    </MemberPage>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  title: { ...memberType.title, fontSize: 28, marginVertical: 3 },
  scan: { alignSelf: 'center', width: '85%', maxWidth: 288, minHeight: 252, borderRadius: 24, padding: 20, gap: 16, alignItems: 'center', justifyContent: 'center' },
  qr: { backgroundColor: '#FFFFFF', borderRadius: 8, overflow: 'hidden' },
  code: { ...memberType.heading, fontSize: 22 },
  instructions: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 23, textAlign: 'center' },
});

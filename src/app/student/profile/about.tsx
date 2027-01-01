import { useState } from 'react';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { BeaconMark } from '@/components/beacon/beacon-auth-layout';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { MemberBody, MemberPage, MemberSectionTitle, memberPageStyles, useMemberPalette } from '@/components/beacon/member-page';
import { MemberRow, memberType } from '@/components/beacon/member-ui';
import { BottomSheetDrawer } from '@/components/ui/bottom-sheet-drawer';

export default function AboutBeaconScreen() {
  const router = useRouter();
  const palette = useMemberPalette();
  const [drawer, setDrawer] = useState<'legal' | 'changes' | null>(null);
  const version = Constants.expoConfig?.version ?? 'Unavailable';
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/profile');
  return (
    <>
      <MemberPage title="About Beacon" onBack={back} footer={<BeaconButton label="Done" onPress={back} />}>
        <View style={[memberPageStyles.card, styles.brand, { backgroundColor: palette.soft }]}>
          <BeaconMark width={116} />
          <Text style={[styles.name, { color: palette.text }]}>Beacon</Text>
          <Text style={[styles.ministry, { color: palette.muted }]}>Young Ambassadors of Heaven</Text>
          <Text style={[styles.church, { color: palette.text }]}>Bible Baptist Church Tanza</Text>
          <Text style={[styles.version, { color: palette.muted }]}>Version {version}</Text>
        </View>
        <View style={memberPageStyles.section}>
          <MemberSectionTitle>About the app</MemberSectionTitle>
          <MemberBody>Beacon helps members discover youth activities, track participation and redeem rewards.</MemberBody>
        </View>
        <View style={memberPageStyles.section}>
          <MemberSectionTitle>More information</MemberSectionTitle>
          <MemberRow title="Changelog" description="Explore the current version" icon="time-outline" onPress={() => setDrawer('changes')} />
          <MemberRow title="Legal & credits" description="Copyright, branding and app information" icon="document-text-outline" onPress={() => setDrawer('legal')} />
        </View>
        <Text style={[styles.copyright, { color: palette.muted }]}>© {new Date().getFullYear()} Bible Baptist Church Tanza</Text>
      </MemberPage>
      <BottomSheetDrawer visible={drawer !== null} onClose={() => setDrawer(null)} scrollable>
        <View style={styles.drawerContent}>
          {drawer === 'changes' ? <>
            <MemberSectionTitle>Changelog</MemberSectionTitle>
            <Text style={[styles.drawerHeading, { color: palette.text }]}>Version {version}</Text>
            <MemberBody>Current version highlights</MemberBody>
            <MemberBody>• Browse quests, submit activities and track their status.{'\n'}• View points and redeem available rewards.{'\n'}• Access your member pass, account settings and help guide.</MemberBody>
            <MemberBody>Earlier release notes are not available.</MemberBody>
          </> : <>
            <MemberSectionTitle>Legal & credits</MemberSectionTitle>
            <Text style={[styles.drawerHeading, { color: palette.text }]}>Copyright</Text>
            <MemberBody>© {new Date().getFullYear()} Bible Baptist Church Tanza. All rights reserved.</MemberBody>
            <Text style={[styles.drawerHeading, { color: palette.text }]}>Name & logo</Text>
            <MemberBody>Beacon and its logo identify this app for Bible Baptist Church Tanza. Other product names and logos belong to their respective owners.</MemberBody>
            <Text style={[styles.drawerHeading, { color: palette.text }]}>Privacy & terms</Text>
            <MemberBody>For questions about your account, use of the app or how your information is handled, please contact a youth leader.</MemberBody>
          </>}
          <BeaconButton label="Close" variant="soft" onPress={() => setDrawer(null)} />
        </View>
      </BottomSheetDrawer>
    </>
  );
}

const styles = StyleSheet.create({
  brand: { minHeight: 250, alignItems: 'center', justifyContent: 'center', gap: 8 },
  name: { ...memberType.title, fontSize: 32 },
  ministry: { fontFamily: 'Inter_400Regular', fontSize: 14, textAlign: 'center' },
  church: { fontFamily: 'Inter_500Medium', fontSize: 14, textAlign: 'center' },
  version: { fontFamily: 'Inter_400Regular', fontSize: 13, marginTop: 4 },
  copyright: { fontFamily: 'Inter_400Regular', fontSize: 12, textAlign: 'center' },
  drawerContent: { gap: 14, paddingBottom: 8 },
  drawerHeading: { fontFamily: 'Inter_600SemiBold', fontSize: 16, marginTop: 4 },
});

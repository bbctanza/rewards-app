import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { MemberBody, MemberPage, MemberSectionTitle, memberPageStyles } from '@/components/beacon/member-page';

export default function MemberPrivacyScreen() {
  const router = useRouter();
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/profile');
  return (
    <MemberPage title="Privacy & data" onBack={back}>
      <View style={memberPageStyles.section}>
        <MemberSectionTitle>Your information</MemberSectionTitle>
        <MemberBody>Beacon uses account and activity information to provide your profile, quests, points and rewards.</MemberBody>
      </View>
      <View style={memberPageStyles.section}>
        <MemberSectionTitle>Questions or requests</MemberSectionTitle>
        <MemberBody>For questions about your information, or to request access, correction or deletion of your account or data, contact a youth leader at Bible Baptist Church Tanza.</MemberBody>
        <MemberBody>Requests are handled with your youth leader; submitting or deleting data directly in the app is not available here yet.</MemberBody>
      </View>
    </MemberPage>
  );
}

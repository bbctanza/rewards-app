import { useRouter } from 'expo-router';
import { MemberAccountGroups, MemberAccountHeader } from '@/components/beacon/member-account';
import { MemberPage } from '@/components/beacon/member-page';

export default function MemberSettingsScreen() {
  const router = useRouter();
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/profile');
  return (
    <MemberPage title="Settings" onBack={back}>
      <MemberAccountHeader onPress={() => router.push('/student/profile/edit')} />
      <MemberAccountGroups />
    </MemberPage>
  );
}

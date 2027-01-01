import { useRouter } from 'expo-router';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { MemberEmpty, MemberPage } from '@/components/beacon/member-page';

export default function MemberAchievementsScreen() {
  const router = useRouter();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/student/rewards'));

  return (
    <MemberPage
      title="Achievements"
      onBack={back}
      footer={<BeaconButton label="Back to rewards" variant="soft" onPress={back} />}
    >
      <MemberEmpty
        title="No achievements yet"
        description="Your achievements will appear here."
        icon="trophy-outline"
      />
    </MemberPage>
  );
}

import { StyleSheet, Text, View } from 'react-native';
import { BeaconButton, BeaconLink } from '@/components/beacon/beacon-controls';
import { BeaconIcon } from '@/components/beacon/beacon-icons';
import { MemberBody, MemberPage, MemberSectionTitle, memberPageStyles } from '@/components/beacon/member-page';
import { MemberHero, MemberRow, memberType } from '@/components/beacon/member-ui';

export function MemberEventView({ title, description, onBack, onQuest, backLabel = 'Back to Home' }: {
  title: string; description?: string | null; onBack: () => void; onQuest?: () => void; backLabel?: string;
}) {
  return (
    <MemberPage title="Event details" onBack={onBack}
      footer={<BeaconButton label={backLabel} variant="soft" onPress={onBack} />}>
      <MemberHero home style={styles.hero}>
        <View style={styles.icon}><BeaconIcon name="calendar" tint="#006844" /></View>
        <Text style={styles.subtitle}>Upcoming activity</Text>
        <Text style={styles.title}>{title}</Text>
      </MemberHero>
      <View style={memberPageStyles.section}>
        <MemberSectionTitle>Event information</MemberSectionTitle>
        <MemberRow title="Schedule" description="To be announced" icon="calendar-outline" />
        <MemberRow title="Venue" description="To be announced" icon="home-outline" />
      </View>
      <View style={memberPageStyles.section}>
        <MemberSectionTitle>About the gathering</MemberSectionTitle>
        <MemberBody>{description || 'More information will be added by the youth ministry.'}</MemberBody>
        {onQuest && <View style={{ alignSelf: 'flex-start' }}><BeaconLink label="View quest" onPress={onQuest} /></View>}
      </View>
    </MemberPage>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 200, borderRadius: 24, justifyContent: 'center', gap: 14 },
  icon: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#D6F0DE', alignItems: 'center', justifyContent: 'center' },
  subtitle: { ...memberType.label, color: '#E1F3E8', fontSize: 13 },
  title: { ...memberType.heading, fontSize: 29, color: '#FFFFFF' },
});

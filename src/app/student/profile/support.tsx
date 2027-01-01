import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BackHandler, Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { MemberBody, MemberPage, MemberSectionTitle, useMemberPalette } from '@/components/beacon/member-page';
import { MemberRow } from '@/components/beacon/member-ui';
import { useToast } from '@/context/ToastContext';

const topics = [
  { title: 'Getting started', description: 'Find your way around Beacon', icon: 'compass-outline', sections: [
    ['Home', 'See your points, upcoming activities and recent activity. Use Member pass to show your membership code.'],
    ['Explore', 'Use the bottom navigation to open Quests, Journey, Rewards and Profile. Pull down on supported lists to refresh them.'],
  ] },
  { title: 'Quests & activities', description: 'Find and complete a quest', icon: 'book-outline', sections: [
    ['Find a quest', 'Open Quests and choose Available. Tap a quest to read its details and instructions. Use See all to browse more quests.'],
    ['Submit proof', 'For a quest that requires proof, open the activity and add a note or photo before submitting it for review. Check In review for its status.'],
    ['Staff verification', 'For a staff verification quest, follow the instructions on the activity screen and ask a youth leader to record your participation.'],
    ['Track progress', 'Use Completed to see completed quests and quest history to review your submissions. If a submission needs attention, speak to your youth leader.'],
  ] },
  { title: 'Points & history', description: 'Understand your balance', icon: 'wallet-outline', sections: [
    ['Earning points', 'Complete activities and have them recorded or approved by a youth leader. Points are added when participation is confirmed.'],
    ['Points history', 'Open History from Home or your points card to see recorded activity and changes to your balance. Contact a leader if something looks wrong.'],
  ] },
  { title: 'Rewards & claims', description: 'Redeem and collect rewards', icon: 'gift-outline', sections: [
    ['Redeem a reward', 'Open Rewards, choose a reward and review its point cost and availability before confirming. Redeeming uses points from your balance.'],
    ['Collect your reward', 'Open My claims or Claimed and select the reward. Show its verification code to a youth leader to receive it.'],
    ['Availability', 'A reward may be unavailable if you do not have enough points or its stock or claim limit has been reached.'],
  ] },
  { title: 'Member pass', description: 'Show your membership code', icon: 'person-outline', sections: [
    ['Using your pass', 'Open Member pass from Home or Profile and show your code to a youth leader when they need to verify your membership.'],
  ] },
  { title: 'Account & security', description: 'Profile, password and notifications', icon: 'shield-checkmark-outline', sections: [
    ['Your profile', 'Open Profile to view your account and update your profile details and preferences.'],
    ['Password', 'Use Security while signed in to manage your password. If you cannot sign in, use Forgot password on the sign-in screen.'],
    ['Notifications', 'Check your notification settings in Profile and your device settings if you are not receiving updates.'],
  ] },
  { title: 'Troubleshooting', description: 'Try these steps if something goes wrong', icon: 'build-outline', sections: [
    ['Refresh', 'Check your internet connection and pull down to refresh the list. If the problem continues, reopen the app.'],
    ['Need help?', 'Tell your youth leader what you were trying to do and what happened. Use Report an issue to prepare the details for them. Never include your password.'],
  ] },
] as const;

const categories = ['Account & sign in', 'Quests & submissions', 'Points & history', 'Rewards & claims', 'Member pass', 'Notifications', 'App display or navigation', 'Other'] as const;
type Topic = (typeof topics)[number];

export default function MemberSupportScreen() {
  const router = useRouter();
  const palette = useMemberPalette();
  const { showError } = useToast();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [reporting, setReporting] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [attempted, setAttempted] = useState(false);
  const back = useCallback(() => {
    if (categoryOpen) setCategoryOpen(false);
    else if (topic) setTopic(null);
    else if (reporting) setReporting(false);
    else if (router.canGoBack()) router.back();
    else router.replace('/student/profile');
  }, [categoryOpen, topic, reporting, router]);
  useFocusEffect(useCallback(() => {
    if (!topic && !reporting) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => listener.remove();
  }, [back, topic, reporting]));

  const shareReport = async () => {
    setAttempted(true);
    if (!category || !description.trim()) return;
    const message = `Beacon issue report\n\nCategory: ${category}\n\nWhat happened:\n${description.trim()}`;
    try {
      if (process.env.EXPO_OS === 'web') {
        await Linking.openURL(`mailto:?subject=${encodeURIComponent('Beacon issue report')}&body=${encodeURIComponent(message)}`);
      } else {
        await Share.share({ title: 'Beacon issue report', message });
      }
    } catch {
      showError('Could not open sharing', 'Please try again or contact your youth leader directly.');
    }
  };

  return (
    <MemberPage title={topic?.title ?? (reporting ? 'Report an issue' : 'Help & support')} onBack={back}
      footer={reporting ? <BeaconButton label="Choose how to send" onPress={shareReport} /> : undefined}>
      {topic ? topic.sections.map(([heading, body]) => (
        <View key={heading} style={styles.group}><MemberSectionTitle>{heading}</MemberSectionTitle><MemberBody>{body}</MemberBody></View>
      )) : reporting ? (
        <>
          <MemberBody>Choose a category and describe what happened. You can then send the report to your youth leader using your preferred app. Please do not include passwords.</MemberBody>
          <View style={[styles.group, styles.categoryGroup]}>
            <MemberSectionTitle>What is the issue about?</MemberSectionTitle>
            <View style={styles.dropdown}>
            <Pressable accessibilityRole="button" accessibilityLabel="Issue category" accessibilityValue={{ text: category ?? 'Choose a category' }}
              accessibilityState={{ expanded: categoryOpen }} onPress={() => setCategoryOpen((open) => !open)}
              style={[styles.option, { backgroundColor: palette.field, borderColor: attempted && !category ? '#C43D45' : categoryOpen ? palette.link : palette.border }]}>
              <Text style={[styles.optionText, { color: category ? palette.text : palette.muted }]}>{category ?? 'Choose a category'}</Text>
              <Ionicons name={categoryOpen ? 'chevron-up' : 'chevron-down'} size={20} color={palette.muted} />
            </Pressable>
            {categoryOpen && <View style={[styles.menu, { backgroundColor: palette.field, borderColor: palette.border }]}>
              <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.menuScroll}>
              {categories.map((item) => (
                <Pressable key={item} accessibilityRole="radio" accessibilityState={{ checked: category === item }}
                  onPress={() => { setCategory(item); setCategoryOpen(false); }} style={styles.menuItem}>
                  <Text style={[styles.optionText, { color: palette.text }]}>{item}</Text>
                  {category === item && <Ionicons name="checkmark" size={20} color={palette.link} />}
                </Pressable>
              ))}
              </ScrollView>
            </View>}
            </View>
            {attempted && !category && <Text style={styles.error}>Choose a category.</Text>}
          </View>
          <View style={styles.group}>
            <MemberSectionTitle>What happened?</MemberSectionTitle>
            <MemberBody>Include the screen, what you tried and what you expected to happen.</MemberBody>
            <TextInput accessibilityLabel="Issue description" multiline maxLength={2000} value={description} onChangeText={setDescription}
              placeholder="Describe the issue..." placeholderTextColor={palette.muted} textAlignVertical="top"
              style={[styles.input, { color: palette.text, backgroundColor: palette.field, borderColor: attempted && !description.trim() ? '#C43D45' : palette.border }]} />
            {attempted && !description.trim() && <Text style={styles.error}>Describe the issue.</Text>}
          </View>
        </>
      ) : (
        <>
          <View style={styles.group}><MemberSectionTitle>How can we help?</MemberSectionTitle><MemberBody>Explore the guide or share a problem with your youth leader.</MemberBody></View>
          <View style={styles.group}><MemberSectionTitle>App guide</MemberSectionTitle>
            {topics.map((item) => <MemberRow key={item.title} title={item.title} description={item.description} icon={item.icon} onPress={() => setTopic(item)} />)}
          </View>
          <View style={styles.group}><MemberSectionTitle>Still need help?</MemberSectionTitle>
            <MemberRow title="Report an issue" description="Prepare details to send to your youth leader" icon="chatbubble-ellipses-outline" onPress={() => setReporting(true)} />
          </View>
        </>
      )}
    </MemberPage>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  categoryGroup: { zIndex: 2 },
  dropdown: { position: 'relative', zIndex: 1 },
  option: { minHeight: 52, borderWidth: 1, borderRadius: 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  optionText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 14 },
  menu: { position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4, borderWidth: 1, borderRadius: 10, overflow: 'hidden', elevation: 8, boxShadow: '0 4px 12px rgba(0, 0, 0, 0.16)' },
  menuScroll: { maxHeight: 336 },
  menuItem: { minHeight: 42, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { minHeight: 140, borderWidth: 1, borderRadius: 10, padding: 16, fontFamily: 'Inter_400Regular', fontSize: 15 },
  error: { color: '#C43D45', fontFamily: 'Inter_400Regular', fontSize: 13 },
});

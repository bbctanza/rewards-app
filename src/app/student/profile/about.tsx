import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: '1',
    question: 'How do I earn points?',
    answer: 'Complete quests listed on your Quests tab and submit proof (photos/text). Leaders and staff will review your submission and award points upon approval.',
  },
  {
    id: '2',
    question: 'How long does quest approval take?',
    answer: 'Most submissions are reviewed within 24 hours. High-value quests (≥ 500 points) require dual approvals from 2 staff members.',
  },
  {
    id: '3',
    question: 'How do I redeem prizes?',
    answer: 'Head over to the Rewards Store tab, select your desired prize, and tap Redeem. Present your redemption QR pass to staff to receive your physical prize.',
  },
  {
    id: '4',
    question: 'Can I edit my display name or picture?',
    answer: 'Yes! Tap on your profile card at the top of the Profile tab to change your display name or upload a new photo from your device.',
  },
];

export default function ProfileAboutScreen() {
  const router = useRouter();
  const colors = useTheme();

  const [expandedFaq, setExpandedFaq] = useState<string | null>('1');

  const toggleFaq = (id: string) => {
    setExpandedFaq(prev => (prev === id ? null : id));
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header Bar */}
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>FAQ & About</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* App Info Card */}
        <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border, alignItems: 'center' }]}>
          <View style={[styles.appIconBg, { backgroundColor: colors.inputBackground }]}>
            <Ionicons name="gift" size={40} color={colors.text} />
          </View>

          <Text style={[styles.appName, { color: colors.text }]}>Rewards Hub</Text>
          <Text style={[styles.appVersion, { color: colors.textMuted }]}>Version 1.0.0 (Expo SDK 56)</Text>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Text style={[styles.appDesc, { color: colors.textMuted }]}>
            Gamified rewards ecosystem built with React Native, Expo 56, and Supabase. Earn points by completing quests and redeem awesome real-world rewards!
          </Text>
        </View>

        {/* FAQ Section */}
        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}>Frequently Asked Questions</Text>

        <View style={[styles.groupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          {FAQ_ITEMS.map((item, index) => {
            const isExpanded = expandedFaq === item.id;
            const isLast = index === FAQ_ITEMS.length - 1;

            return (
              <View key={item.id}>
                <TouchableOpacity
                  style={styles.faqRow}
                  onPress={() => toggleFaq(item.id)}
                  activeOpacity={0.7}>
                  <Text style={[styles.faqQuestion, { color: colors.text }]}>{item.question}</Text>
                  <Ionicons
                    name={isExpanded ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>

                {isExpanded && (
                  <Text style={[styles.faqAnswer, { color: colors.textMuted }]}>{item.answer}</Text>
                )}

                {!isLast && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  card: {
    borderRadius: 10,
    padding: 24,
    borderWidth: 1,
  },
  appIconBg: {
    width: 76,
    height: 76,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  appName: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 4,
  },
  appVersion: {
    fontSize: 13,
  },
  divider: {
    width: '100%',
    height: 1,
    marginVertical: 16,
    opacity: 0.5,
  },
  appDesc: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },
  groupCard: {
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderWidth: 1,
  },
  faqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  faqQuestion: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
    paddingRight: 10,
  },
  faqAnswer: {
    fontSize: 14,
    lineHeight: 20,
    paddingBottom: 16,
  },
});

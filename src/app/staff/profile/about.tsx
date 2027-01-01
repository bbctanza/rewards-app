import { backOrReplace } from '@/utils/back-navigation';
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const FAQ_ITEMS = [
  {
    id: "1",
    question: "How do I grant points to a member?",
    answer:
      "Navigate to Give Points tab, search the member's name or ID, enter the points amount and reason, then confirm. The grant is logged and immediately credited to their balance.",
  },
  {
    id: "2",
    question: "How do I approve a quest submission?",
    answer:
      "Go to the Approval tab to see pending proof submissions. Review the proof text or media, then tap Approve or Reject. High-value quests (≥500 pts) require dual-staff approval.",
  },
  {
    id: "3",
    question: "How do I process a reward redemption?",
    answer:
      "Visit the Claims tab to see redemption requests. Verify the member's ID, confirm the item is available, then mark as fulfilled. The audit log is automatically updated.",
  },
  {
    id: "4",
    question: "Can I edit or reverse a grant?",
    answer:
      "Point grants are immutable for audit integrity. If a correction is needed, an admin must issue a corrective grant. Contact your admin to handle reversals.",
  },
  {
    id: "5",
    question: 'What does "Staff Check" quest type mean?',
    answer:
      "Staff Check quests require a staff member to physically verify the member completed a real-world task before granting points via the Give Points flow.",
  },
];

export default function StaffAboutScreen() {
  const router = useRouter();
  const colors = useTheme();
  const [expandedFaq, setExpandedFaq] = useState<string | null>("1");

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => backOrReplace(router, '/staff/profile')}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          FAQ & About
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* App Info Card */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.cardBackground,
              borderColor: colors.border,
              alignItems: "center",
            },
          ]}
        >
          <View
            style={[
              styles.appIconBg,
              { backgroundColor: "rgba(59, 130, 246, 0.12)" },
            ]}
          >
            <Ionicons name="shield-checkmark" size={40} color="#3B82F6" />
          </View>
          <Text style={[styles.appName, { color: colors.text }]}>
            Rewards Hub — Staff
          </Text>
          <Text style={[styles.appVersion, { color: colors.textMuted }]}>
            Version 1.0.0 (Expo SDK 56)
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.appDesc, { color: colors.textMuted }]}>
            Staff panel for managing quest approvals, point grants, redemption
            fulfillments, and member activity tracking. Built with React Native,
            Expo 56, and Supabase.
          </Text>
        </View>

        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          Staff FAQ
        </Text>
        <View
          style={[
            styles.groupCard,
            {
              backgroundColor: colors.cardBackground,
              borderColor: colors.border,
            },
          ]}
        >
          {FAQ_ITEMS.map((item, index) => {
            const isExpanded = expandedFaq === item.id;
            return (
              <View key={item.id}>
                <TouchableOpacity
                  style={styles.faqRow}
                  onPress={() => setExpandedFaq(isExpanded ? null : item.id)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.faqQuestion, { color: colors.text }]}>
                    {item.question}
                  </Text>
                  <Ionicons
                    name={isExpanded ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
                {isExpanded && (
                  <Text style={[styles.faqAnswer, { color: colors.textMuted }]}>
                    {item.answer}
                  </Text>
                )}
                {index < FAQ_ITEMS.length - 1 && (
                  <View
                    style={[styles.divider, { backgroundColor: colors.border }]}
                  />
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "800", fontFamily: "Inter_700Bold" },
  container: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
  card: { borderRadius: 10, padding: 24, borderWidth: 1 },
  appIconBg: {
    width: 76,
    height: 76,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  appName: {
    fontSize: 22,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    marginBottom: 4,
  },
  appVersion: { fontSize: 13, fontFamily: "Inter_500Medium" },
  divider: { width: "100%", height: 1, marginVertical: 16, opacity: 0.5 },
  appDesc: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    textAlign: "center",
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginBottom: 10,
  },
  groupCard: {
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderWidth: 1,
  },
  faqRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  faqQuestion: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    flex: 1,
    paddingRight: 10,
  },
  faqAnswer: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    lineHeight: 20,
    paddingBottom: 16,
  },
});

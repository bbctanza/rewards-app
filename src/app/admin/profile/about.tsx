import { backOrReplace } from '@/utils/back-navigation';
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ADMIN_FAQ_ITEMS = [
  {
    id: "1",
    question: "How do I manage rewards and stock quantities?",
    answer:
      "Navigate to the Rewards tab to create, edit, or archive rewards. You can set points required, total stock quantities, per-user claim limits, and expiration durations.",
  },
  {
    id: "2",
    question: "How do soft-deletions and archiving work?",
    answer:
      "Swiping left on a reward card moves it to Trash, while swiping right archives it with a 15-day auto-deletion timer. Archived or deleted items can be restored anytime from the Archived tab.",
  },
  {
    id: "3",
    question: "How do I manage registered users and assign roles?",
    answer:
      "Access the User Manager from the Home dashboard to view all members, filter by role (Student, Staff, Admin), and update user permissions or account statuses.",
  },
  {
    id: "4",
    question: "How are audit logs generated and reviewed?",
    answer:
      "All manual point grants, reward updates, deletions, and user role adjustments automatically create immutable audit log entries visible under the Audit Logs screen.",
  },
  {
    id: "5",
    question: "How does dual-approval work for high-value quests?",
    answer:
      "Quests worth ≥500 points require two separate approvals from staff members before points are credited to a student's balance.",
  },
];

export default function AdminAboutScreen() {
  const router = useRouter();
  const colors = useTheme();
  const [expandedFaq, setExpandedFaq] = useState<string | null>("1");

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {/* Header Bar */}
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => backOrReplace(router, '/admin/profile')}>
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
              { backgroundColor: "rgba(239, 68, 68, 0.12)" },
            ]}
          >
            <Ionicons name="shield-half-outline" size={40} color="#EF4444" />
          </View>
          <Text style={[styles.appName, { color: colors.text }]}>
            Rewards Hub — Admin
          </Text>
          <Text style={[styles.appVersion, { color: colors.textMuted }]}>
            Version 1.0.0 (Expo SDK 56)
          </Text>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.appDesc, { color: colors.textMuted }]}>
            Administrative control center for managing rewards catalog, quest
            configurations, user role authorities, audit logs, and system analytics. Built with React Native, Expo 56, and Supabase.
          </Text>
        </View>

        {/* FAQ Section */}
        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          Admin FAQ & Knowledge Base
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
          {ADMIN_FAQ_ITEMS.map((item, index) => {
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
                {index < ADMIN_FAQ_ITEMS.length - 1 && (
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

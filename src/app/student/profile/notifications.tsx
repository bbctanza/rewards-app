import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';

export default function ProfileNotificationsScreen() {
  const router = useRouter();
  const colors = useTheme();

  const [pushEnabled, setPushEnabled] = useState(true);
  const [questAlerts, setQuestAlerts] = useState(true);
  const [rewardAlerts, setRewardAlerts] = useState(true);
  const [milestoneAlerts, setMilestoneAlerts] = useState(false);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header Bar */}
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Notification Preferences</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

        {/* SECTION 1: MASTER NOTIFICATIONS */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>General Alerts</Text>
        <View style={[styles.groupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Allow Push Notifications</Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>Receive alerts on your device</Text>
              </View>
            </View>
            <Switch
              value={pushEnabled}
              onValueChange={setPushEnabled}
              trackColor={{ false: '#D1D5DB', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* SECTION 2: SPECIFIC ALERTS */}
        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}>Activity Notifications</Text>
        <View style={[styles.groupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="checkmark-done-circle" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Quest Approvals</Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>Notify when staff approves a quest</Text>
              </View>
            </View>
            <Switch
              value={questAlerts}
              onValueChange={setQuestAlerts}
              disabled={!pushEnabled}
              trackColor={{ false: '#D1D5DB', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="gift" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Reward Redemptions</Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>Alert when prize claims are ready</Text>
              </View>
            </View>
            <Switch
              value={rewardAlerts}
              onValueChange={setRewardAlerts}
              disabled={!pushEnabled}
              trackColor={{ false: '#D1D5DB', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="trophy" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Point Milestones</Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>Celebrate point balance streaks</Text>
              </View>
            </View>
            <Switch
              value={milestoneAlerts}
              onValueChange={setMilestoneAlerts}
              disabled={!pushEnabled}
              trackColor={{ false: '#D1D5DB', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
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
    fontFamily: 'Inter_700Bold',
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
    marginBottom: 10,
  },
  groupCard: {
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 4,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  settingSub: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginTop: 2,
  },
  divider: {
    height: 1,
    opacity: 0.5,
  },
});

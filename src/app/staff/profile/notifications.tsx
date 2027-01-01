import { backOrReplace } from '@/utils/back-navigation';
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const STAFF_PRIMARY = "#3B82F6";

export default function StaffNotificationsScreen() {
  const router = useRouter();
  const colors = useTheme();

  const [pushEnabled, setPushEnabled] = useState(true);
  // Staff-specific notifications
  const [newSubmissions, setNewSubmissions] = useState(true);
  const [redemptionRequests, setRedemptionRequests] = useState(true);
  const [lowStockAlerts, setLowStockAlerts] = useState(true);
  const [questExpiry, setQuestExpiry] = useState(false);
  const [approvalReminders, setApprovalReminders] = useState(true);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => backOrReplace(router, '/staff/profile')}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Notification Preferences
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Master Push Toggle */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          General Alerts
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
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Allow Push Notifications
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Receive alerts on your device
                </Text>
              </View>
            </View>
            <Switch
              value={pushEnabled}
              onValueChange={setPushEnabled}
              trackColor={{ false: "#D1D5DB", true: STAFF_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Staff-Specific Notifications */}
        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          Staff Activity Alerts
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
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="document-text" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  New Proof Submissions
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Alert when members submit quest proofs
                </Text>
              </View>
            </View>
            <Switch
              value={newSubmissions}
              onValueChange={setNewSubmissions}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: STAFF_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="gift" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Redemption Requests
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Alert when members redeem rewards
                </Text>
              </View>
            </View>
            <Switch
              value={redemptionRequests}
              onValueChange={setRedemptionRequests}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: STAFF_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons
                name="checkmark-done-circle"
                size={20}
                color={colors.text}
              />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Approval Reminders
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Remind about pending submissions
                </Text>
              </View>
            </View>
            <Switch
              value={approvalReminders}
              onValueChange={setApprovalReminders}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: STAFF_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Inventory & Quest Alerts */}
        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          Inventory & Quest Alerts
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
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="warning" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Low Stock Warnings
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Alert when prize stock drops below 5
                </Text>
              </View>
            </View>
            <Switch
              value={lowStockAlerts}
              onValueChange={setLowStockAlerts}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: STAFF_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="time" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Quest Expiry Reminders
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Alert 24h before a quest expires
                </Text>
              </View>
            </View>
            <Switch
              value={questExpiry}
              onValueChange={setQuestExpiry}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: STAFF_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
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
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginBottom: 10,
  },
  groupCard: {
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 4,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  settingInfo: { flexDirection: "row", alignItems: "center", gap: 14, flex: 1 },
  settingLabel: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  settingSub: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2 },
  divider: { height: 1, opacity: 0.5 },
});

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

const ADMIN_PRIMARY = "#EF4444";

export default function AdminNotificationsScreen() {
  const router = useRouter();
  const colors = useTheme();

  const [pushEnabled, setPushEnabled] = useState(true);
  const [userSignups, setUserSignups] = useState(true);
  const [systemAlerts, setSystemAlerts] = useState(true);
  const [staffActions, setStaffActions] = useState(true);
  const [auditLogs, setAuditLogs] = useState(true);
  const [storageAlerts, setStorageAlerts] = useState(true);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => backOrReplace(router, '/admin/profile')}>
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
              trackColor={{ false: "#D1D5DB", true: ADMIN_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          Admin & System Alerts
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
              <Ionicons name="people" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  New User Signups
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Alert when new users join the system
                </Text>
              </View>
            </View>
            <Switch
              value={userSignups}
              onValueChange={setUserSignups}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: ADMIN_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="alert-circle" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  System Alerts
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Critical system warnings and errors
                </Text>
              </View>
            </View>
            <Switch
              value={systemAlerts}
              onValueChange={setSystemAlerts}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: ADMIN_PRIMARY }}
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
                  Staff Actions
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Alert on staff role changes & permissions
                </Text>
              </View>
            </View>
            <Switch
              value={staffActions}
              onValueChange={setStaffActions}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: ADMIN_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          Audit & Storage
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
                  Audit Log Notifications
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Track significant system events
                </Text>
              </View>
            </View>
            <Switch
              value={auditLogs}
              onValueChange={setAuditLogs}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: ADMIN_PRIMARY }}
              thumbColor="#FFFFFF"
            />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="cloud-upload" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Storage Alerts
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Alert when storage usage is high
                </Text>
              </View>
            </View>
            <Switch
              value={storageAlerts}
              onValueChange={setStorageAlerts}
              disabled={!pushEnabled}
              trackColor={{ false: "#D1D5DB", true: ADMIN_PRIMARY }}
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

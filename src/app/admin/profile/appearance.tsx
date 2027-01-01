import { backOrReplace } from '@/utils/back-navigation';
import { useAppTheme } from "@/context/ThemeContext";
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

export default function AdminAppearanceScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { themePreference, setThemePreference } = useAppTheme();
  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Back" style={styles.backBtn} onPress={() => backOrReplace(router, '/admin/profile')}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Appearance & Theme
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Visual Theme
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
          <View style={styles.themePickerRow}>
            {/* Light */}
            <TouchableOpacity
              style={styles.themeOption}
              onPress={() => setThemePreference("light")}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.deviceMockup,
                  styles.lightMockup,
                  themePreference === "light" && styles.selectedMockupBorder,
                ]}
              >
                <View style={styles.mockupHeaderLight} />
                <View style={styles.mockupCardLight} />
                <View style={styles.mockupPillLight} />
                <View style={styles.mockupNavLight} />
              </View>
              <Text style={[styles.themeLabel, { color: colors.text }]}>
                Light
              </Text>
              <View
                style={[
                  styles.radioCircle,
                  {
                    borderColor:
                      themePreference === "light"
                        ? ADMIN_PRIMARY
                        : colors.border,
                  },
                ]}
              >
                {themePreference === "light" && (
                  <View
                    style={[
                      styles.radioDot,
                      { backgroundColor: ADMIN_PRIMARY },
                    ]}
                  />
                )}
              </View>
            </TouchableOpacity>

            {/* Dark */}
            <TouchableOpacity
              style={styles.themeOption}
              onPress={() => setThemePreference("dark")}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.deviceMockup,
                  styles.darkMockup,
                  themePreference === "dark" && styles.selectedMockupBorder,
                ]}
              >
                <View style={styles.mockupHeaderDark} />
                <View style={styles.mockupCardDark} />
                <View style={styles.mockupPillDark} />
                <View style={styles.mockupNavDark} />
              </View>
              <Text style={[styles.themeLabel, { color: colors.text }]}>
                Dark
              </Text>
              <View
                style={[
                  styles.radioCircle,
                  {
                    borderColor:
                      themePreference === "dark"
                        ? ADMIN_PRIMARY
                        : colors.border,
                  },
                ]}
              >
                {themePreference === "dark" && (
                  <View
                    style={[
                      styles.radioDot,
                      { backgroundColor: ADMIN_PRIMARY },
                    ]}
                  />
                )}
              </View>
            </TouchableOpacity>

            {/* System */}
            <TouchableOpacity
              style={styles.themeOption}
              onPress={() => setThemePreference("system")}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.deviceMockup,
                  styles.splitMockup,
                  themePreference === "system" && styles.selectedMockupBorder,
                ]}
              >
                <View style={styles.splitHalfLight}>
                  <View style={styles.mockupHeaderLight} />
                  <View style={styles.mockupCardLight} />
                  <View style={styles.mockupPillLight} />
                </View>
                <View style={styles.splitHalfDark}>
                  <View style={styles.mockupHeaderDark} />
                  <View style={styles.mockupCardDark} />
                  <View style={styles.mockupPillDark} />
                </View>
              </View>
              <Text style={[styles.themeLabel, { color: colors.text }]}>
                System
              </Text>
              <View
                style={[
                  styles.radioCircle,
                  {
                    borderColor:
                      themePreference === "system"
                        ? ADMIN_PRIMARY
                        : colors.border,
                  },
                ]}
              >
                {themePreference === "system" && (
                  <View
                    style={[
                      styles.radioDot,
                      { backgroundColor: ADMIN_PRIMARY },
                    ]}
                  />
                )}
              </View>
            </TouchableOpacity>
          </View>
        </View>

        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          Interaction & System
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
              <Ionicons name="hardware-chip" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Haptic Feedback
                </Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>
                  Vibration on buttons & actions
                </Text>
              </View>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={setHapticsEnabled}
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
    paddingVertical: 18,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  themePickerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  themeOption: { flex: 1, alignItems: "center" },
  deviceMockup: {
    width: "100%",
    height: 110,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 8,
    overflow: "hidden",
    marginBottom: 10,
  },
  selectedMockupBorder: { borderColor: "#EF4444", borderWidth: 2.5 },
  lightMockup: { backgroundColor: "#F8FAFC" },
  darkMockup: { backgroundColor: "#09090B" },
  splitMockup: { flexDirection: "row", padding: 0 },
  splitHalfLight: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    padding: 6,
    borderRightWidth: 1,
    borderRightColor: "#CBD5E1",
  },
  splitHalfDark: { flex: 1, backgroundColor: "#09090B", padding: 6 },
  mockupHeaderLight: {
    height: 12,
    borderRadius: 6,
    backgroundColor: "#E2E8F0",
    marginBottom: 6,
  },
  mockupCardLight: {
    height: 38,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    marginBottom: 6,
  },
  mockupPillLight: {
    height: 8,
    width: "60%",
    borderRadius: 4,
    backgroundColor: "#09090B",
  },
  mockupNavLight: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#CBD5E1",
    marginTop: "auto",
  },
  mockupHeaderDark: {
    height: 12,
    borderRadius: 6,
    backgroundColor: "#121214",
    marginBottom: 6,
  },
  mockupCardDark: {
    height: 38,
    borderRadius: 8,
    backgroundColor: "#18181B",
    marginBottom: 6,
  },
  mockupPillDark: {
    height: 8,
    width: "60%",
    borderRadius: 4,
    backgroundColor: "#FAFAFA",
  },
  mockupNavDark: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#27272A",
    marginTop: "auto",
  },
  themeLabel: {
    fontSize: 14,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
    marginBottom: 8,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  settingInfo: { flexDirection: "row", alignItems: "center", gap: 14, flex: 1 },
  settingLabel: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  settingSub: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2 },
});

import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Alert } from "@/utils/alert";
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function StaffSecurityScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { user } = useAuth();

  const handleOAuthConnect = (provider: string) => {
    Alert.alert(
      `${provider} Single Sign-On`,
      `${provider} OAuth login integration is planned and ready for deployment in the next release.`,
    );
  };

  const handlePasswordReset = async () => {
    if (!user?.email) return;
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email);
      if (error) throw error;
      Alert.alert(
        "Reset Email Sent",
        `A password reset link was sent to ${user.email}.`,
      );
    } catch (err: any) {
      Alert.alert("Reset Failed", err.message ?? "Could not send reset link.");
    }
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Security
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Account Credentials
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
              <Ionicons name="mail" size={20} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Account Email
                </Text>
                <Text
                  style={[styles.settingSub, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {user?.email ?? "No email bound"}
                </Text>
              </View>
            </View>
            <Ionicons name="checkmark-circle" size={18} color="#10B981" />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <TouchableOpacity
            style={styles.settingRow}
            onPress={handlePasswordReset}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="key" size={20} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>
                Reset Password
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          Linked Social Accounts (OAuth)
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
          {(["Google", "Apple", "Discord"] as const).map(
            (provider, index, arr) => (
              <React.Fragment key={provider}>
                <TouchableOpacity
                  style={styles.settingRow}
                  onPress={() => handleOAuthConnect(provider)}
                >
                  <View style={styles.settingInfo}>
                    <Ionicons
                      name={`logo-${provider.toLowerCase()}` as any}
                      size={20}
                      color={colors.text}
                    />
                    <Text style={[styles.settingLabel, { color: colors.text }]}>
                      {provider}
                      {provider === "Google"
                        ? " Account"
                        : provider === "Apple"
                          ? " ID"
                          : " Account"}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text
                      style={[styles.settingSub, { color: colors.textMuted }]}
                    >
                      Connect
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={colors.textMuted}
                    />
                  </View>
                </TouchableOpacity>
                {index < arr.length - 1 && (
                  <View
                    style={[styles.divider, { backgroundColor: colors.border }]}
                  />
                )}
              </React.Fragment>
            ),
          )}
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
    borderRadius: 24,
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

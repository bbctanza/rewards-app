import { useAuth } from "@/context/AuthContext";
import { useAppTheme } from "@/context/ThemeContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/utils/alert";
import {
    ActivityIndicator,
    Image,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

type AuditLogRow = Database["public"]["Tables"]["audit_logs"]["Row"];

export function ProfileSettingsContent() {
  const { profile, user, signOut, refreshProfile } = useAuth();
  const { isDark, toggleTheme } = useAppTheme();
  const colors = useTheme();

  const [history, setHistory] = useState<AuditLogRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [editNameModal, setEditNameModal] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState(
    profile?.display_name || "",
  );
  const [newAvatarUrl, setNewAvatarUrl] = useState(profile?.avatar_url || "");
  const [savingName, setSavingName] = useState(false);

  const [pushNotifications, setPushNotifications] = useState(true);

  // Fetch relevant audit history
  const fetchHistory = useCallback(async () => {
    if (!profile?.id) return;
    try {
      let query = supabase.from("audit_logs").select("*");
      if (profile.role === "user") {
        query = query.eq("recipient_id", profile.id);
      } else {
        query = query.eq("actor_id", profile.id);
      }
      const { data, error } = await query
        .order("created_at", { ascending: false })
        .limit(20);

      if (!error && data) {
        setHistory(data);
      }
    } catch (e) {
      console.error(e);
    }
  }, [profile?.id, profile?.role]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshProfile(), fetchHistory()]);
    setRefreshing(false);
  }, [refreshProfile, fetchHistory]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handlePickDeviceImage = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "Camera roll permission is required to select photos.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0].uri) {
        setNewAvatarUrl(result.assets[0].uri);
      }
    } catch (e: any) {
      Alert.alert("Error selecting image", e.message);
    }
  };

  const handleSaveProfile = async () => {
    if (!newDisplayName.trim()) {
      Alert.alert("Validation Error", "Display name cannot be empty.");
      return;
    }
    try {
      setSavingName(true);
      const { error } = await (supabase
        .from("profiles") as any)
        .update({
          display_name: newDisplayName.trim(),
          avatar_url: newAvatarUrl.trim() || null,
        })
        .eq("id", profile?.id || "");

      if (error) throw error;

      await refreshProfile();
      setEditNameModal(false);
      Alert.alert(
        "Profile Updated",
        "Your display name and picture have been updated.",
      );
    } catch (err: any) {
      Alert.alert("Update Failed", err.message ?? "Could not update profile.");
    } finally {
      setSavingName(false);
    }
  };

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

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut();
          } catch (e: any) {
            Alert.alert("Error", e.message);
          }
        },
      },
    ]);
  };

  const getRoleBadgeColor = () => {
    if (profile?.role === "admin")
      return { bg: "rgba(239, 68, 68, 0.15)", text: "#EF4444" };
    if (profile?.role === "staff")
      return { bg: "rgba(59, 130, 246, 0.15)", text: "#3B82F6" };
    return { bg: "rgba(16, 185, 129, 0.15)", text: "#10B981" };
  };

  const roleColor = getRoleBadgeColor();
  const truncatedId = profile?.id
    ? `${profile.id.slice(0, 8)}...${profile.id.slice(-4)}`
    : "ID: Unknown";

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Sleek Profile Card Header */}
        <View
          style={[
            styles.profileCard,
            {
              backgroundColor: colors.cardBackground,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Top User Info Section */}
          <TouchableOpacity
            style={styles.topProfileSection}
            onPress={() => {
              setNewDisplayName(profile?.display_name || "");
              setNewAvatarUrl(profile?.avatar_url || "");
              setEditNameModal(true);
            }}
            activeOpacity={0.7}
          >
            {profile?.avatar_url ? (
              <Image
                source={{ uri: profile.avatar_url }}
                style={styles.avatarImage}
              />
            ) : (
              <View
                style={[
                  styles.avatarCircle,
                  { backgroundColor: roleColor.text },
                ]}
              >
                <Text style={styles.avatarInitial}>
                  {profile?.display_name
                    ? profile.display_name[0].toUpperCase()
                    : "U"}
                </Text>
              </View>
            )}

            <View style={styles.profileTextContainer}>
              <View style={styles.nameBadgeRow}>
                <Text
                  style={[styles.displayName, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {profile?.display_name ?? "User"}
                </Text>
                <View
                  style={[styles.roleBadge, { backgroundColor: roleColor.bg }]}
                >
                  <Text style={[styles.roleText, { color: roleColor.text }]}>
                    {profile?.role.toUpperCase()}
                  </Text>
                </View>
              </View>

              <View style={styles.emailRow}>
                <Ionicons
                  name="mail-outline"
                  size={14}
                  color={colors.textMuted}
                />
                <Text
                  style={[styles.emailText, { color: colors.textMuted }]}
                  numberOfLines={1}
                >
                  {user?.email ?? "staff@rewards.app"}
                </Text>
              </View>
            </View>

            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.textMuted}
            />
          </TouchableOpacity>

          <View
            style={[styles.cardDivider, { backgroundColor: colors.border }]}
          />

          {/* Bottom ID & QR Trigger Section */}
          <TouchableOpacity
            style={styles.bottomQrSection}
            onPress={() => setShowQrModal(true)}
            activeOpacity={0.7}
          >
            <View style={styles.idRow}>
              <Ionicons name="key" size={20} color={colors.text} />
              <Text
                style={[styles.idText, { color: colors.text }]}
                numberOfLines={1}
              >
                {truncatedId}
              </Text>
            </View>

            <View style={styles.qrBadge}>
              <Ionicons name="qr-code" size={22} color={colors.text} />
            </View>
          </TouchableOpacity>
        </View>

        {/* ACCOUNT & OAUTH SETTINGS */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Account & Security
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
          {/* User Email */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="mail" size={20} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>
                Email
              </Text>
            </View>
            <View style={styles.rightValueRow}>
              <Text
                style={[styles.valueSub, { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {user?.email ?? "Bound"}
              </Text>
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Social Accounts */}
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => handleOAuthConnect("Google")}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="logo-google" size={18} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>
                Google Account
              </Text>
            </View>
            <View style={styles.rightValueRow}>
              <Text style={[styles.valueSub, { color: colors.textMuted }]}>
                Connect
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </View>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => handleOAuthConnect("Apple")}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="logo-apple" size={18} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>
                Apple ID
              </Text>
            </View>
            <View style={styles.rightValueRow}>
              <Text style={[styles.valueSub, { color: colors.textMuted }]}>
                Connect
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </View>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => handleOAuthConnect("Discord")}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="logo-discord" size={18} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>
                Discord Account
              </Text>
            </View>
            <View style={styles.rightValueRow}>
              <Text style={[styles.valueSub, { color: colors.textMuted }]}>
                Connect
              </Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </View>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Password Reset */}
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

        {/* GENERAL PREFERENCES */}
        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}
        >
          General Preferences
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
          {/* Dark Mode Toggle */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons
                name={isDark ? "moon" : "sunny"}
                size={20}
                color={colors.text}
              />
              <Text style={[styles.settingLabel, { color: colors.text }]}>
                Dark Mode
              </Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: "#D1D5DB", true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Notifications */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={20} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>
                Push Notifications
              </Text>
            </View>
            <Switch
              value={pushNotifications}
              onValueChange={setPushNotifications}
              trackColor={{ false: "#D1D5DB", true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={handleSignOut}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={20} color="#EF4444" />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={editNameModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          >
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Edit Profile Picture & Name
              </Text>

              {/* Avatar Preview */}
              <View style={styles.modalAvatarContainer}>
                <TouchableOpacity
                  onPress={handlePickDeviceImage}
                  activeOpacity={0.8}
                >
                  {newAvatarUrl ? (
                    <Image
                      source={{ uri: newAvatarUrl }}
                      style={styles.modalAvatarImage}
                    />
                  ) : (
                    <View
                      style={[
                        styles.modalAvatarCircle,
                        { backgroundColor: roleColor.text },
                      ]}
                    >
                      <Text style={styles.modalAvatarInitial}>
                        {newDisplayName ? newDisplayName[0].toUpperCase() : "U"}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.modalPickBtn}
                  onPress={handlePickDeviceImage}
                >
                  <Ionicons
                    name="image-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <Text
                    style={[styles.modalPickText, { color: colors.primary }]}
                  >
                    Choose Photo from Device
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Display Name Input */}
              <Text style={[styles.subLabel, { color: colors.textMuted }]}>
                Display Name
              </Text>
              <TextInput
                style={[
                  styles.modalInput,
                  {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                value={newDisplayName}
                onChangeText={setNewDisplayName}
                placeholder="Enter new display name..."
                placeholderTextColor={colors.textMuted}
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={[
                    styles.modalBtn,
                    { backgroundColor: colors.inputBackground },
                  ]}
                  onPress={() => setEditNameModal(false)}
                >
                  <Text style={[styles.modalBtnText, { color: colors.text }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                  onPress={handleSaveProfile}
                  disabled={savingName}
                >
                  {savingName ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>
                      Save
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* QR Code Modal */}
      <Modal visible={showQrModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              styles.qrCardModal,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowQrModal(false)}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>

            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {profile?.role?.toUpperCase()} ID Pass
            </Text>
            <Text style={[styles.qrModalSubtitle, { color: colors.textMuted }]}>
              Scan to verify identity
            </Text>

            <View style={styles.qrWrapper}>
              {profile?.id ? (
                <QRCode
                  value={JSON.stringify({
                    id: profile.id,
                    name: profile.display_name,
                    role: profile.role,
                    type: "rewards_user_id",
                  })}
                  size={180}
                  backgroundColor="#FFFFFF"
                  color="#0F172A"
                />
              ) : null}
            </View>

            <Text style={[styles.qrCodeIdText, { color: colors.textMuted }]}>
              ID: {profile?.id}
            </Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
  },
  profileCard: {
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  topProfileSection: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 16,
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 9999,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  avatarImage: {
    width: 58,
    height: 58,
    borderRadius: 9999,
    marginRight: 14,
  },
  avatarInitial: {
    fontSize: 26,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  profileTextContainer: {
    flex: 1,
    justifyContent: "center",
  },
  nameBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  displayName: {
    fontSize: 18,
    fontWeight: "800",
  },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleText: {
    fontSize: 10,
    fontWeight: "800",
  },
  emailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  emailText: {
    fontSize: 13,
    fontWeight: "500",
  },
  cardDivider: {
    height: 1,
    opacity: 0.6,
  },
  bottomQrSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 16,
  },
  idRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  idText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  qrBadge: {
    padding: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 10,
  },
  groupCard: {
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderWidth: 1,
    marginBottom: 20,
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
  settingInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  rightValueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  valueSub: {
    fontSize: 14,
    fontWeight: "500",
  },
  divider: {
    height: 1,
    opacity: 0.5,
  },
  signOutBtn: {
    flexDirection: "row",
    height: 52,
    borderRadius: 12,
    backgroundColor: "rgba(239, 68, 68, 0.12)",
    borderWidth: 1.2,
    borderColor: "rgba(239, 68, 68, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  signOutText: {
    color: "#EF4444",
    fontSize: 15,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    width: "100%",
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    marginVertical: 40,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 16,
  },
  modalAvatarContainer: {
    alignItems: "center",
    marginBottom: 16,
  },
  modalAvatarImage: {
    width: 80,
    height: 80,
    borderRadius: 9999,
    marginBottom: 8,
  },
  modalAvatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 9999,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  modalAvatarInitial: {
    fontSize: 32,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  modalPickBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: "rgba(245, 158, 11, 0.12)",
  },
  modalPickText: {
    color: "#F59E0B",
    fontSize: 13,
    fontWeight: "700",
  },
  subLabel: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  modalInput: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  modalBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 6,
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  qrCardModal: {
    alignItems: "center",
    position: "relative",
    paddingVertical: 28,
  },
  modalCloseBtn: {
    position: "absolute",
    top: 16,
    right: 16,
  },
  qrModalSubtitle: {
    fontSize: 13,
    marginBottom: 20,
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    marginBottom: 14,
  },
  qrCodeIdText: {
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
});

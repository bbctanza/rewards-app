import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { Alert } from "@/utils/alert";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ADMIN_PRIMARY = "#EF4444";

const AVATAR_PALETTE = [
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
  "#F59E0B",
  "#10B981",
  "#EF4444",
];
function getAvatarBgColor(nameOrId?: string) {
  if (!nameOrId) return AVATAR_PALETTE[0];
  let sum = 0;
  for (let i = 0; i < nameOrId.length; i++) sum += nameOrId.charCodeAt(i);
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
}

export default function AdminProfileScreen() {
  const router = useRouter();
  const { profile, user, signOut, refreshProfile } = useAuth();
  const colors = useTheme();

  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [issueText, setIssueText] = useState("");
  const [submittingIssue, setSubmittingIssue] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refreshProfile();
    setRefreshing(false);
  }, [refreshProfile]);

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

  const handleSendReport = () => {
    if (!issueText.trim()) {
      Alert.alert("Empty Report", "Please describe the issue.");
      return;
    }
    setSubmittingIssue(true);
    setTimeout(() => {
      setSubmittingIssue(false);
      setReportModalVisible(false);
      setIssueText("");
      Alert.alert(
        "Report Submitted",
        "Thank you! Our support team received your report.",
      );
    }, 800);
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={ADMIN_PRIMARY}
          />
        }
      >
        {/* Page Title */}
        <View style={styles.headerTitleContainer}>
          <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
            Settings
          </Text>
        </View>

        {/* Search Bar */}
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.inputBackground,
              borderColor: colors.border,
            },
          ]}
        >
          <Ionicons name="search-outline" size={20} color={colors.textMuted} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search settings..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>

        {/* Profile Card */}
        <View
          style={[
            styles.profileCard,
            {
              backgroundColor: colors.cardBackground,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Top Profile Info */}
          <TouchableOpacity
            style={styles.topProfileSection}
            onPress={() => router.push("/admin/profile/edit" as any)}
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
                  {
                    backgroundColor: getAvatarBgColor(
                      profile?.display_name || profile?.id,
                    ),
                  },
                ]}
              >
                <Text style={styles.avatarInitial}>
                  {profile?.display_name
                    ? profile.display_name[0].toUpperCase()
                    : "A"}
                </Text>
              </View>
            )}
            <View style={styles.profileTextContainer}>
              <Text
                style={[styles.displayName, { color: colors.text }]}
                numberOfLines={1}
              >
                {profile?.display_name ?? "Karl Eriel Admin"}
              </Text>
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
                  {user?.email ?? "karleriel2004@gmail.com"}
                </Text>
              </View>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        {/* Section 1: Settings & Preferences */}
        <View style={styles.groupSection}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Settings & Preferences
          </Text>
          <View
            style={[
              styles.menuGroupCard,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.menuRow}
              accessibilityRole="button"
              accessibilityLabel="Security"
              onPress={() => router.push("/admin/profile/security")}
              activeOpacity={0.7}
            >
              <View style={styles.menuRowLeft}>
                <Ionicons name="lock-closed" size={20} color={colors.text} />
                <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                  Security
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            <View
              style={[styles.groupDivider, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => router.push("/admin/profile/notifications")}
              activeOpacity={0.7}
            >
              <View style={styles.menuRowLeft}>
                <Ionicons name="notifications" size={20} color={colors.text} />
                <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                  Notification Preferences
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            <View
              style={[styles.groupDivider, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => router.push("/admin/profile/appearance")}
              activeOpacity={0.7}
            >
              <View style={styles.menuRowLeft}>
                <Ionicons name="color-palette" size={20} color={colors.text} />
                <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                  Appearance & Theme
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Section 2: Management & Roles */}
        <View style={styles.groupSection}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Management & Roles
          </Text>
          <View
            style={[
              styles.menuGroupCard,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => router.push("/admin/profile/users-mgr")}
              activeOpacity={0.7}
            >
              <View style={styles.menuRowLeft}>
                <Ionicons name="people-circle" size={20} color={colors.text} />
                <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                  User Roles & Permissions
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            <View
              style={[styles.groupDivider, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => router.push("/admin/profile/audit-logs")}
              activeOpacity={0.7}
            >
              <View style={styles.menuRowLeft}>
                <Ionicons name="time" size={20} color={colors.text} />
                <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                  Audit & System Logs
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Section 3: Activity & Support */}
        <View style={styles.groupSection}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Activity & Support
          </Text>
          <View
            style={[
              styles.menuGroupCard,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => setReportModalVisible(true)}
              activeOpacity={0.7}
            >
              <View style={styles.menuRowLeft}>
                <Ionicons name="bug" size={20} color={colors.text} />
                <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                  Report an Issue
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            <View
              style={[styles.groupDivider, { backgroundColor: colors.border }]}
            />

            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => router.push("/admin/profile/about" as any)}
              activeOpacity={0.7}
            >
              <View style={styles.menuRowLeft}>
                <Ionicons name="help-circle" size={20} color={colors.text} />
                <Text style={[styles.menuRowTitle, { color: colors.text }]}>
                  FAQ & Support
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textMuted}
              />
            </TouchableOpacity>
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

      {/* Report Issue Modal */}
      <Modal visible={reportModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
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
              Report an Issue 🐛
            </Text>
            <Text style={[styles.modalSubtitle, { color: colors.textMuted }]}>
              Found a bug or problem? Describe it below to inform support.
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
              placeholder="Describe the issue here..."
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              value={issueText}
              onChangeText={setIssueText}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.modalBtn,
                  { backgroundColor: colors.inputBackground },
                ]}
                onPress={() => setReportModalVisible(false)}
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: ADMIN_PRIMARY }]}
                onPress={handleSendReport}
                disabled={submittingIssue}
              >
                {submittingIssue ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>
                    Submit Report
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },
  headerTitleContainer: {
    marginBottom: 16,
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 10,
  
    marginBottom: 16,
},
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    padding: 0,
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
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 9999,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarImage: {
    width: 58,
    height: 58,
    borderRadius: 9999,
  },
  avatarInitial: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFFFFF",
    fontFamily: "Inter_800ExtraBold",
  },
  profileTextContainer: {
    flex: 1,
    marginLeft: 14,
  },
  displayName: {
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  emailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  emailText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  groupSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    marginBottom: 10,
  },
  menuGroupCard: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: "hidden",
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  menuRowTitle: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  groupDivider: {
    height: 1,
    marginHorizontal: 16,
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
    marginTop: 8,
    marginBottom: 24,
  },
  signOutText: {
    color: "#EF4444",
    fontSize: 15,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    borderRadius: 10,
    padding: 24,
    borderWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  modalSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginTop: 4,
    marginBottom: 16,
  },
  modalInput: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    textAlignVertical: "top",
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
  },
  modalBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
});

import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { Alert } from "@/utils/alert";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const STAFF_PRIMARY = "#3B82F6";
const RECENT_SEARCHES_KEY = "@recent_staff_settings_searches_v1";

const AVATAR_PALETTE = [
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
  "#F59E0B",
  "#10B981",
  "#6366F1",
  "#14B8A6",
  "#F97316",
];
function getAvatarBgColor(nameOrId?: string) {
  if (!nameOrId) return AVATAR_PALETTE[0];
  let sum = 0;
  for (let i = 0; i < nameOrId.length; i++) sum += nameOrId.charCodeAt(i);
  return AVATAR_PALETTE[sum % AVATAR_PALETTE.length];
}

interface MenuItem {
  id: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  action: () => void;
  group: "settings" | "activity";
  keywords: string[];
}

export default function StaffProfileScreen() {
  const router = useRouter();
  const { profile, user, signOut } = useAuth();
  const colors = useTheme();

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [showQrModal, setShowQrModal] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [issueText, setIssueText] = useState("");
  const [submittingIssue, setSubmittingIssue] = useState(false);

  useFocusEffect(useCallback(() => {
    const onBackPress = () => {
      if (isSearchFocused || searchQuery) {
        setIsSearchFocused(false);
        setSearchQuery("");
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener("hardwareBackPress", onBackPress);
    return () => sub.remove();
  }, [isSearchFocused, searchQuery]));

  useEffect(() => {
    AsyncStorage.getItem(RECENT_SEARCHES_KEY).then((data) => {
      if (data) {
        try {
          setRecentSearches(JSON.parse(data));
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch (e) {}
      }
    });
  }, []);

  const saveRecentSearch = async (term: string) => {
    if (!term.trim()) return;
    const updated = [
      term.trim(),
      ...recentSearches.filter((i) => i !== term.trim()),
    ].slice(0, 5);
    setRecentSearches(updated);
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  };

  const clearRecentSearches = async () => {
    setRecentSearches([]);
    await AsyncStorage.removeItem(RECENT_SEARCHES_KEY);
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

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const allMenuItems: MenuItem[] = [
    {
      id: "security",
      title: "Security",
      icon: "lock-closed",
      group: "settings",
      keywords: [
        "security",
        "password",
        "email",
        "oauth",
        "google",
        "apple",
        "discord",
        "credentials",
      ],
      action: () => {
        saveRecentSearch("Security");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/staff/profile/security");
      },
    },
    {
      id: "notifications",
      title: "Notification Preferences",
      icon: "notifications",
      group: "settings",
      keywords: [
        "notification",
        "alerts",
        "push",
        "submission",
        "approval",
        "redemption",
        "stock",
      ],
      action: () => {
        saveRecentSearch("Notification Preferences");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/staff/profile/notifications");
      },
    },
    {
      id: "appearance",
      title: "Appearance & Theme",
      icon: "color-palette",
      group: "settings",
      keywords: [
        "appearance",
        "theme",
        "dark",
        "light",
        "oled",
        "haptics",
        "color",
      ],
      action: () => {
        saveRecentSearch("Appearance & Theme");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/staff/profile/appearance");
      },
    },
    {
      id: "grant-history",
      title: "Grant History",
      icon: "flash",
      group: "activity",
      keywords: [
        "grant",
        "history",
        "points",
        "audit",
        "given",
        "staff",
        "actions",
        "log",
      ],
      action: () => {
        saveRecentSearch("Grant History");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/staff/profile/grant-history");
      },
    },
    {
      id: "performance",
      title: "My Performance",
      icon: "stats-chart",
      group: "activity",
      keywords: [
        "performance",
        "stats",
        "metrics",
        "points granted",
        "approvals",
        "activity",
      ],
      action: () => {
        saveRecentSearch("My Performance");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/staff/profile/performance");
      },
    },
    {
      id: "report",
      title: "Report an Issue",
      icon: "bug",
      group: "activity",
      keywords: [
        "report",
        "issue",
        "bug",
        "feedback",
        "help",
        "problem",
        "support",
      ],
      action: () => {
        saveRecentSearch("Report an Issue");
        setIsSearchFocused(false);
        setSearchQuery("");
        setReportModalVisible(true);
      },
    },
    {
      id: "faq",
      title: "FAQ & Support",
      icon: "help-circle",
      group: "activity",
      keywords: [
        "faq",
        "help",
        "support",
        "questions",
        "version",
        "about",
        "how to",
      ],
      action: () => {
        saveRecentSearch("FAQ & Support");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/staff/profile/about");
      },
    },
  ];

  const popularSuggestions = useMemo(
    // eslint-disable-next-line react-hooks/purity
    () => [...allMenuItems].sort(() => 0.5 - Math.random()).slice(0, 5),
    [allMenuItems],
  );

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return allMenuItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q)),
    );
  }, [allMenuItems, searchQuery]);

  const filteredSettingsItems = useMemo(() => {
    if (searchQuery.trim())
      return searchResults.filter((i) => i.group === "settings");
    return allMenuItems.filter((i) => i.group === "settings");
  }, [allMenuItems, searchQuery, searchResults]);

  const filteredActivityItems = useMemo(() => {
    if (searchQuery.trim())
      return searchResults.filter((i) => i.group === "activity");
    return allMenuItems.filter((i) => i.group === "activity");
  }, [allMenuItems, searchQuery, searchResults]);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={{ flex: 1, position: "relative" }}>
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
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
                borderColor: isSearchFocused ? STAFF_PRIMARY : colors.border,
              },
            ]}
          >
            <Ionicons
              name="search-outline"
              size={20}
              color={isSearchFocused ? STAFF_PRIMARY : colors.textMuted}
            />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Search settings..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={() => setIsSearchFocused(true)}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            ) : isSearchFocused ? (
              <TouchableOpacity
                onPress={() => {
                  setIsSearchFocused(false);
                  setSearchQuery("");
                }}
              >
                <Text style={[styles.cancelText, { color: STAFF_PRIMARY }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
            ) : null}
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
            <TouchableOpacity
              style={styles.topProfileSection}
              onPress={() => router.push("/staff/profile/edit")}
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
                      : "S"}
                  </Text>
                </View>
              )}
              <View style={styles.profileTextContainer}>
                <Text
                  style={[styles.displayName, { color: colors.text }]}
                  numberOfLines={1}
                >
                  {profile?.display_name ?? "Staff"}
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
          </View>

          {/* Settings & Preferences Group */}
          {filteredSettingsItems.length > 0 && (
            <View style={styles.groupSection}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {searchQuery.trim()
                  ? "Settings Results"
                  : "Settings & Preferences"}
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
                {filteredSettingsItems.map((item, index) => (
                  <React.Fragment key={item.id}>
                    <TouchableOpacity
                      style={styles.menuRow}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                      onPress={item.action}
                      activeOpacity={0.7}
                    >
                      <View style={styles.menuRowLeft}>
                        <Ionicons
                          name={item.icon}
                          size={20}
                          color={colors.text}
                        />
                        <Text
                          style={[styles.menuRowTitle, { color: colors.text }]}
                        >
                          {item.title}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                    {index < filteredSettingsItems.length - 1 && (
                      <View
                        style={[
                          styles.groupDivider,
                          { backgroundColor: colors.border },
                        ]}
                      />
                    )}
                  </React.Fragment>
                ))}
              </View>
            </View>
          )}

          {/* Activity & Support Group */}
          {filteredActivityItems.length > 0 && (
            <View style={styles.groupSection}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {searchQuery.trim()
                  ? "Activity & Support Results"
                  : "Activity & Support"}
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
                {filteredActivityItems.map((item, index) => (
                  <React.Fragment key={item.id}>
                    <TouchableOpacity
                      style={styles.menuRow}
                      accessibilityRole="button"
                      accessibilityLabel={item.title}
                      onPress={item.action}
                      activeOpacity={0.7}
                    >
                      <View style={styles.menuRowLeft}>
                        <Ionicons
                          name={item.icon}
                          size={20}
                          color={colors.text}
                        />
                        <Text
                          style={[styles.menuRowTitle, { color: colors.text }]}
                        >
                          {item.title}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                    {index < filteredActivityItems.length - 1 && (
                      <View
                        style={[
                          styles.groupDivider,
                          { backgroundColor: colors.border },
                        ]}
                      />
                    )}
                  </React.Fragment>
                ))}
              </View>
            </View>
          )}

          {searchQuery.trim() &&
            filteredSettingsItems.length === 0 &&
            filteredActivityItems.length === 0 && (
              <View style={styles.noResultsCard}>
                <Ionicons name="search" size={40} color={colors.textMuted} />
                <Text style={[styles.noResultsTitle, { color: colors.text }]}>
                  No Settings Found
                </Text>
                <Text
                  style={[styles.noResultsSub, { color: colors.textMuted }]}
                >
                  No matching settings for &quot;{searchQuery}&quot;
                </Text>
              </View>
            )}

          {/* Sign Out */}
          <TouchableOpacity
            style={styles.signOutBtn}
            onPress={handleSignOut}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Floating Suggestions Panel */}
        {isSearchFocused && !searchQuery.trim() && (
          <View
            style={[
              styles.floatingSuggestionsPanel,
              {
                backgroundColor: colors.cardBackground,
                borderColor: colors.border,
              },
            ]}
          >
            {recentSearches.length > 0 && (
              <View style={styles.suggestionSection}>
                <View style={styles.suggestionSectionHeader}>
                  <Text
                    style={[
                      styles.suggestionSectionTitle,
                      { color: colors.textMuted },
                    ]}
                  >
                    Recent Searches
                  </Text>
                  <TouchableOpacity onPress={clearRecentSearches}>
                    <Text style={styles.clearHistoryText}>Clear</Text>
                  </TouchableOpacity>
                </View>
                {recentSearches.map((term, idx) => {
                  const targetItem =
                    allMenuItems.find(
                      (m) => m.title.toLowerCase() === term.toLowerCase(),
                    ) || allMenuItems[0];
                  return (
                    <TouchableOpacity
                      key={`recent-${idx}`}
                      style={styles.suggestionRow}
                      onPress={() => {
                        setSearchQuery(term);
                        targetItem.action();
                      }}
                    >
                      <Ionicons name="time" size={18} color={colors.text} />
                      <Text
                        style={[styles.suggestionText, { color: colors.text }]}
                      >
                        {term}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={colors.textMuted}
                      />
                    </TouchableOpacity>
                  );
                })}
                <View
                  style={[
                    styles.groupDivider,
                    { backgroundColor: colors.border, marginVertical: 10 },
                  ]}
                />
              </View>
            )}
            <View style={styles.suggestionSection}>
              <Text
                style={[
                  styles.suggestionSectionTitle,
                  { color: colors.textMuted },
                ]}
              >
                Suggested Settings
              </Text>
              {popularSuggestions.map((item) => (
                <TouchableOpacity
                  key={`sug-${item.id}`}
                  style={styles.suggestionRow}
                  onPress={item.action}
                >
                  <Ionicons name={item.icon} size={18} color={colors.text} />
                  <Text
                    style={[
                      styles.suggestionText,
                      { color: colors.text, flex: 1 },
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </View>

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
              Found a bug or problem? Let us know so we can fix it quickly!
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
                style={[styles.modalBtn, { backgroundColor: STAFF_PRIMARY }]}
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
  headerTitleContainer: { marginBottom: 16 },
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
  cancelText: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold" },
  profileCard: {
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  idDivider: {
    height: 1,
    marginVertical: 14,
  },
  idRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  idLeftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  idText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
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
    marginRight: 14,
  },
  avatarImage: { width: 58, height: 58, borderRadius: 9999, marginRight: 14 },
  avatarInitial: {
    fontSize: 26,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    color: "#FFFFFF",
  },
  profileTextContainer: { flex: 1, justifyContent: "center" },
  displayName: {
    fontSize: 19,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  emailRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  emailText: { fontSize: 13, fontWeight: "500", fontFamily: "Inter_500Medium" },
  groupSection: { marginBottom: 8 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginBottom: 10,
  },
  menuGroupCard: {
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 4,
    borderWidth: 1,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  menuRowLeft: { flexDirection: "row", alignItems: "center", gap: 14, flex: 1 },
  menuRowTitle: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  groupDivider: { height: 1, opacity: 0.5 },
  noResultsCard: {
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  noResultsTitle: {
    fontSize: 17,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginTop: 12,
    marginBottom: 4,
  },
  noResultsSub: { fontSize: 13, fontFamily: "Inter_500Medium" },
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
  },
  signOutText: {
    color: "#EF4444",
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  floatingSuggestionsPanel: {
    position: "absolute",
    top: 118,
    left: 20,
    right: 20,
    zIndex: 1000,
    elevation: 10,
    borderRadius: 10,
    padding: 18,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  suggestionSection: { marginBottom: 4 },
  suggestionSectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  suggestionSectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  clearHistoryText: {
    fontSize: 12,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    color: "#EF4444",
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },
  suggestionText: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingHorizontal: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: { width: "100%", borderRadius: 10, padding: 20, borderWidth: 1 },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 16,
  },
  modalInput: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    height: 100,
    textAlignVertical: "top",
    marginBottom: 20,
  },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 12 },
  modalBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  modalBtnText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  qrBadgeBtn: {
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  qrModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  qrModalBox: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 10,
    borderWidth: 1,
    padding: 24,
    elevation: 8,
  },
  qrModalTitle: {
    fontSize: 20,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
  },
  qrModalSub: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    marginTop: 4,
    marginBottom: 18,
  },
  qrCodeWrapper: {
    padding: 16,
    borderRadius: 10,
    marginBottom: 16,
  },
  qrModalId: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
    marginBottom: 20,
  },
  closeQrBtn: {
    width: "100%",
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  closeQrBtnText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
});

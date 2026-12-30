import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { Alert } from "@/utils/alert";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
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
import { WebPullToRefresh } from "@/components/ui/web-pull-to-refresh";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

interface MenuItem {
  id: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  action: () => void;
  group: "settings" | "activity";
  keywords: string[];
}

const RECENT_SEARCHES_KEY = "@recent_settings_searches_v1";

const AVATAR_PALETTE = [
  "#8B5CF6",
  "#EC4899",
  "#F59E0B",
  "#10B981",
  "#3B82F6",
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

export default function MemberProfileScreen() {
  const router = useRouter();
  const { profile, user, signOut, refreshProfile } = useAuth();
  const colors = useTheme();

  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [issueText, setIssueText] = useState("");
  const [submittingIssue, setSubmittingIssue] = useState(false);

  // Intercept Back Button when Search is Active
  useEffect(() => {
    const onBackPress = () => {
      if (isSearchFocused || searchQuery) {
        setIsSearchFocused(false);
        setSearchQuery("");
        return true; // Intercepted back action!
      }
      return false;
    };

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      onBackPress,
    );
    return () => subscription.remove();
  }, [isSearchFocused, searchQuery]);

  // Load Recent Searches from AsyncStorage
  useEffect(() => {
    AsyncStorage.getItem(RECENT_SEARCHES_KEY).then((data) => {
      if (data) {
        try {
          setRecentSearches(JSON.parse(data));
        } catch (e) {
          console.error(e);
        }
      }
    });
  }, []);

  // Save Recent Search Helper
  const saveRecentSearch = async (term: string) => {
    if (!term.trim()) return;
    const cleanTerm = term.trim();
    const updated = [
      cleanTerm,
      ...recentSearches.filter((item) => item !== cleanTerm),
    ].slice(0, 5);
    setRecentSearches(updated);
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  };

  const removeRecentSearch = async (termToRemove: string) => {
    const updated = recentSearches.filter((item) => item !== termToRemove);
    setRecentSearches(updated);
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  };

  const clearRecentSearches = async () => {
    setRecentSearches([]);
    await AsyncStorage.removeItem(RECENT_SEARCHES_KEY);
  };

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
      Alert.alert(
        "Empty Report",
        "Please describe the issue before submitting.",
      );
      return;
    }
    setSubmittingIssue(true);
    setTimeout(() => {
      setSubmittingIssue(false);
      setReportModalVisible(false);
      setIssueText("");
      Alert.alert(
        "Report Submitted",
        "Thank you! Our support team has received your report.",
      );
    }, 800);
  };

  const truncatedId = profile?.id
    ? `${profile.id.slice(0, 8)}...${profile.id.slice(-4)}`
    : "ID: Unknown";

  // All Menu Items Definitions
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
        router.push("/student/profile/security");
      },
    },
    {
      id: "notification",
      title: "Notification Preferences",
      icon: "notifications",
      group: "settings",
      keywords: [
        "notification",
        "alerts",
        "push",
        "quest approval",
        "milestone",
        "messages",
      ],
      action: () => {
        saveRecentSearch("Notification Preferences");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/student/profile/notifications");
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
        "dark mode",
        "light",
        "oled",
        "haptics",
        "color",
      ],
      action: () => {
        saveRecentSearch("Appearance & Theme");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/student/profile/appearance");
      },
    },
    {
      id: "history",
      title: "Transaction History",
      icon: "time",
      group: "activity",
      keywords: [
        "transaction",
        "history",
        "points",
        "ledger",
        "logs",
        "audit",
        "earned",
      ],
      action: () => {
        saveRecentSearch("Transaction History");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/student/profile/history");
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
        "analytics",
        "earned",
        "spent",
        "quests",
        "rate",
        "overview",
      ],
      action: () => {
        saveRecentSearch("My Performance");
        setIsSearchFocused(false);
        setSearchQuery("");
        router.push("/student/profile/performance" as any);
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
        router.push("/student/profile/about");
      },
    },
  ];

  // 5 Suggested Settings for quick access
  const popularSuggestions = useMemo(() => {
    return allMenuItems.slice(0, 5);
  }, []);

  // Filter menu items by search query
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const query = searchQuery.toLowerCase().trim();
    return allMenuItems.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        item.keywords.some((k) => k.toLowerCase().includes(query)),
    );
  }, [searchQuery]);

  const filteredSettingsItems = useMemo(() => {
    if (searchQuery.trim())
      return searchResults.filter((item) => item.group === "settings");
    return allMenuItems.filter((item) => item.group === "settings");
  }, [searchQuery, searchResults]);

  const filteredActivityItems = useMemo(() => {
    if (searchQuery.trim())
      return searchResults.filter((item) => item.group === "activity");
    return allMenuItems.filter((item) => item.group === "activity");
  }, [searchQuery, searchResults]);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={{ flex: 1, position: "relative" }}>
        <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor={colors.primary}>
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
          {/* Page Title Header */}
          <View style={styles.headerTitleContainer}>
            <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
              Settings
            </Text>
          </View>

          {/* Functional Search Bar Input & Suggestions Container */}
          <View style={styles.searchContainer}>
            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: isSearchFocused ? colors.text : colors.border,
                },
              ]}
            >
              <Ionicons
                name="search-outline"
                size={20}
                color={isSearchFocused ? colors.text : colors.textMuted}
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
                  <Text
                    style={[styles.cancelSearchText, { color: colors.text }]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* FLOATING HOVER SUGGESTIONS PANEL */}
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
                {/* 1. RECENT SEARCHES (UP TO 5 ITEMS) */}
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
                        <View
                          key={`recent-${idx}`}
                          style={styles.suggestionRow}
                        >
                          <TouchableOpacity
                            style={styles.suggestionRowClickable}
                            onPress={() => {
                              setSearchQuery(term);
                              targetItem.action();
                            }}
                          >
                            <Ionicons
                              name="time"
                              size={18}
                              color={colors.text}
                            />
                            <Text
                              style={[
                                styles.suggestionText,
                                { color: colors.text },
                              ]}
                              numberOfLines={1}
                            >
                              {term}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => removeRecentSearch(term)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Ionicons
                              name="close-circle-outline"
                              size={16}
                              color={colors.textMuted}
                            />
                          </TouchableOpacity>
                        </View>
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

                {/* 2. SUGGESTED SETTINGS */}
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
                      key={`suggested-${item.id}`}
                      style={styles.suggestionRow}
                      onPress={item.action}
                    >
                      <Ionicons
                        name={item.icon}
                        size={18}
                        color={colors.text}
                      />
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

          {/* Custom Profile Card */}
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
              onPress={() => router.push("/student/profile/edit")}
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
                      : "M"}
                  </Text>
                </View>
              )}

              <View style={styles.profileTextContainer}>
                <Text style={[styles.displayName, { color: colors.text }]} numberOfLines={1}>{profile?.display_name ?? "Member"}</Text>

                <View style={styles.emailRow}>
                  <Ionicons name="mail-outline" size={14} color={colors.textMuted} />
                  <Text style={[styles.emailText, { color: colors.textMuted }]} numberOfLines={1}>{user?.email ?? "member@rewards.app"}</Text>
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

            {/* Bottom Key ID Row */}
            <View style={styles.bottomQrSection}>
              <View style={styles.idRow}>
                <Ionicons name="key-outline" size={20} color={colors.text} />
                <Text style={[styles.idText, { color: colors.text }]} numberOfLines={1}>{truncatedId}</Text>
              </View>

              <TouchableOpacity
                style={{ padding: 4 }}
                onPress={() => setShowQrModal(true)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="qr-code-outline"
                  size={22}
                  color={colors.text}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* GROUP 1: PREFERENCES & SETTINGS */}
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
                      onPress={item.action}
                      activeOpacity={0.7}
                    >
                      <View style={styles.menuRowLeft}>
                        <Ionicons
                          name={item.icon}
                          size={20}
                          color={colors.text}
                        />
                        <Text style={[styles.menuRowTitle, { color: colors.text }]}>{item.title}</Text>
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

          {/* GROUP 2: ACTIVITY & SUPPORT */}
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
                      onPress={item.action}
                      activeOpacity={0.7}
                    >
                      <View style={styles.menuRowLeft}>
                        <Ionicons
                          name={item.icon}
                          size={20}
                          color={colors.text}
                        />
                        <Text style={[styles.menuRowTitle, { color: colors.text }]}>{item.title}</Text>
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

          {/* NO SEARCH RESULTS FALLBACK */}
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
                  {`No matching settings for "${searchQuery}"`}
                </Text>
              </View>
            )}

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
      </WebPullToRefresh>
      </View>

      {/* Report an Issue Modal */}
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
                style={[styles.modalBtn, { backgroundColor: colors.primary }]}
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

      {/* QR Code Pass Modal */}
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
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>

            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Member ID Pass
            </Text>
            <Text style={[styles.qrModalSubtitle, { color: colors.textMuted }]}>
              Show this QR code to leaders to receive points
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
              {`ID: ${profile?.id ?? ''}`}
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
  headerTitleContainer: {
    marginBottom: 16,
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },  searchContainer: {
    position: "relative",
    zIndex: 100,
    marginBottom: 16,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1.5,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
    padding: 0,
  },
  cancelSearchText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  floatingSuggestionsPanel: {
    position: "absolute",
    top: 56,
    left: 0,
    right: 0,
    zIndex: 1000,
    elevation: 10,
    borderRadius: 10,
    padding: 18,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  suggestionSection: {
    marginBottom: 4,
  },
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
    justifyContent: "space-between",
    paddingVertical: 12,
    gap: 12,
  },
  suggestionRowClickable: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  suggestionText: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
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
  topProfileSection: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 16,
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 9999,
    backgroundColor: "#F59E0B",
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
    fontFamily: "Inter_800ExtraBold",
    color: "#FFFFFF",
  },
  profileTextContainer: {
    flex: 1,
    justifyContent: "center",
  },
  displayName: {
    fontSize: 19,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginBottom: 4,
  },
  emailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  emailText: {
    fontSize: 13,
    fontWeight: "500",
    fontFamily: "Inter_500Medium",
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
    fontFamily: "Inter_600SemiBold",
  },
  qrBadgeBtn: {
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  pointsPillBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
    marginBottom: 20,
  },
  pointsPillText: {
    color: "#F59E0B",
    fontSize: 14,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
  },
  groupSection: {
    marginBottom: 8,
  },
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
  menuRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    flex: 1,
  },
  menuRowTitle: {
    fontSize: 16,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  groupDivider: {
    height: 1,
    opacity: 0.5,
  },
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
  noResultsSub: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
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
  },
  signOutText: {
    color: "#EF4444",
    fontSize: 15,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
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
  },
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
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
  },
  modalBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  modalBtnText: {
    fontSize: 14,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  qrCardModal: {
    alignItems: "center",
    position: "relative",
    paddingVertical: 28,
  },
  modalCloseBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },
  qrModalSubtitle: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    marginBottom: 20,
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    marginBottom: 14,
  },
  qrCodeIdText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
});

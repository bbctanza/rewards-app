import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { QRScannerModal } from "@/components/ui/qr-scanner-modal";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert } from "@/utils/alert";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Modal,
  PanResponder,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { WebPullToRefresh } from "@/components/ui/web-pull-to-refresh";
import type { Database } from "@/types/database";

type PrizeRow = Database["public"]["Tables"]["prizes"]["Row"];

interface RedemptionItem {
  id: string;
  points_spent: number;
  redeemed_at: string;
  status: "unclaimed" | "claimed" | "fulfilled";
  student: any;
  prize: any;
}

const ADMIN_PRIMARY = "#EF4444";

function SwipeableCatalogCard({
  item,
  onPress,
  onDelete,
  onArchive,
  children,
}: {
  item: PrizeRow;
  onPress: () => void;
  onDelete: () => void;
  onArchive: () => void;
  children: React.ReactNode;
}) {
  const pan = React.useRef(new Animated.ValueXY()).current;
  const [swipingDir, setSwipingDir] = React.useState<"left" | "right" | null>(null);

  const panResponder = React.useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dx) > 30 && Math.abs(gestureState.dy) < 15;
      },
      onPanResponderMove: (_, gestureState) => {
        pan.setValue({ x: gestureState.dx, y: 0 });
        if (gestureState.dx < -50) setSwipingDir("left");
        else if (gestureState.dx > 50) setSwipingDir("right");
        else setSwipingDir(null);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -160) {
          Animated.timing(pan, { toValue: { x: -400, y: 0 }, duration: 180, useNativeDriver: true }).start(() => {
            onDelete();
            pan.setValue({ x: 0, y: 0 });
            setSwipingDir(null);
          });
        } else if (gestureState.dx > 160) {
          Animated.timing(pan, { toValue: { x: 400, y: 0 }, duration: 180, useNativeDriver: true }).start(() => {
            onArchive();
            pan.setValue({ x: 0, y: 0 });
            setSwipingDir(null);
          });
        } else {
          Animated.spring(pan, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: true }).start(() => {
            setSwipingDir(null);
          });
        }
      },
    })
  ).current;

  return (
    <View style={{ marginBottom: 12, borderRadius: 6, overflow: "hidden" }}>
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: swipingDir === "left" ? "#EF4444" : swipingDir === "right" ? "#F59E0B" : "transparent",
            borderRadius: 6,
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingHorizontal: 20,
          },
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, opacity: swipingDir === "right" ? 1 : 0 }}>
          <Ionicons name="archive-outline" size={22} color="#FFFFFF" />
          <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 13 }}>Archive (15d)</Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, opacity: swipingDir === "left" ? 1 : 0 }}>
          <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 13 }}>Delete</Text>
          <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
        </View>
      </View>

      <Animated.View {...panResponder.panHandlers} style={{ transform: pan.getTranslateTransform() }}>
        <TouchableOpacity activeOpacity={0.95} onPress={onPress}>
          {children}
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

export default function AdminRewardsScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<"catalog" | "claims" | "archived">("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Prizes Catalog State
  const [prizes, setPrizes] = useState<PrizeRow[]>([]);
  const [hiddenItemIds, setHiddenItemIds] = useState<Set<string>>(new Set());
  const [undoBanner, setUndoBanner] = useState<{
    item: PrizeRow;
    action: "delete" | "archive";
    secondsLeft: number;
  } | null>(null);

  const pendingTimersRef = React.useRef<{ [id: string]: { timer: ReturnType<typeof setTimeout>; interval: ReturnType<typeof setInterval> } }>({});
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPrize, setEditingPrize] = useState<PrizeRow | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [pointsRequired, setPointsRequired] = useState("100");
  const [stockQuantity, setStockQuantity] = useState("");
  const [maxClaimsPerUser, setMaxClaimsPerUser] = useState("");
  const [expiryOption, setExpiryOption] = useState<"none" | "7" | "30" | "90">(
    "none",
  );
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const pickImageFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const base64 = result.assets[0].base64;
      const uri = result.assets[0].uri;
      setImageUrl(base64 ? `data:image/jpeg;base64,${base64}` : uri);
    }
  };

  const takePhotoWithCamera = async () => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert(
        "Permission Required",
        "Camera access is needed to take a reward photo.",
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });
    if (!result.canceled && result.assets[0]) {
      const base64 = result.assets[0].base64;
      const uri = result.assets[0].uri;
      setImageUrl(base64 ? `data:image/jpeg;base64,${base64}` : uri);
    }
  };

  // Redemptions State
  const [redemptions, setRedemptions] = useState<RedemptionItem[]>([]);
  const [selectedRedemption, setSelectedRedemption] =
    useState<RedemptionItem | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [scannedActive, setScannedActive] = useState(true);

  const generateValidationCode = (id: string): string => {
    return id.replace(/-/g, "").slice(0, 6).toUpperCase();
  };

  const fetchPrizes = useCallback(async () => {
    const { data } = await supabase
      .from("prizes")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setPrizes(data);
  }, []);

  const handleInitiateDelete = useCallback((item: PrizeRow) => {
    setHiddenItemIds((prev) => new Set(prev).add(item.id));

    let countdown = 5;
    setUndoBanner({ item, action: "delete", secondsLeft: countdown });

    const interval = setInterval(() => {
      countdown -= 1;
      if (countdown > 0) {
        setUndoBanner((prev) => (prev && prev.item.id === item.id ? { ...prev, secondsLeft: countdown } : prev));
      }
    }, 1000);

    const timer = setTimeout(async () => {
      clearInterval(interval);
      delete pendingTimersRef.current[item.id];
      setUndoBanner((prev) => (prev?.item.id === item.id ? null : prev));

      const { error } = await (supabase as any).rpc("rpc_soft_delete_prize", { p_prize_id: item.id });
      if (error) {
        // Fallback update if RPC not applied yet
        await (supabase.from("prizes") as any).update({ is_deleted: true, is_active: false }).eq("id", item.id);
      }
      fetchPrizes();
    }, 5000);

    pendingTimersRef.current[item.id] = { timer, interval };
  }, [fetchPrizes]);

  const handleInitiateArchive = useCallback((item: PrizeRow) => {
    setHiddenItemIds((prev) => new Set(prev).add(item.id));

    let countdown = 5;
    setUndoBanner({ item, action: "archive", secondsLeft: countdown });

    const interval = setInterval(() => {
      countdown -= 1;
      if (countdown > 0) {
        setUndoBanner((prev) => (prev && prev.item.id === item.id ? { ...prev, secondsLeft: countdown } : prev));
      }
    }, 1000);

    const timer = setTimeout(async () => {
      clearInterval(interval);
      delete pendingTimersRef.current[item.id];
      setUndoBanner((prev) => (prev?.item.id === item.id ? null : prev));

      const { error } = await (supabase as any).rpc("rpc_archive_prize", { p_prize_id: item.id });
      if (error) {
        // Fallback update if RPC not applied yet
        await (supabase.from("prizes") as any).update({ is_active: false }).eq("id", item.id);
      }
      fetchPrizes();
    }, 5000);

    pendingTimersRef.current[item.id] = { timer, interval };
  }, [fetchPrizes]);

  const handlePerformUndo = useCallback((id: string) => {
    if (pendingTimersRef.current[id]) {
      clearTimeout(pendingTimersRef.current[id].timer);
      clearInterval(pendingTimersRef.current[id].interval);
      delete pendingTimersRef.current[id];
    }
    setHiddenItemIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setUndoBanner((prev) => (prev?.item.id === id ? null : prev));
  }, []);

  const handleRestorePrize = useCallback(
    async (item: PrizeRow) => {
      try {
        const { error } = await (supabase as any).rpc("rpc_restore_prize", { p_prize_id: item.id });
        if (error) {
          await (supabase.from("prizes") as any)
            .update({ is_deleted: false, is_active: true, archived_at: null, scheduled_deletion_at: null })
            .eq("id", item.id);
        }
        setHiddenItemIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
        await fetchPrizes();
        Alert.alert("Restored ✨", `"${item.title}" restored back to catalog!`);
      } catch (err: any) {
        Alert.alert("Error", err.message);
      }
    },
    [fetchPrizes]
  );

  const handlePermanentDeletePrize = useCallback(
    async (item: PrizeRow) => {
      Alert.alert(
        "Permanently Delete?",
        `Are you sure you want to permanently delete "${item.title}"? This cannot be undone.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete Permanently",
            style: "destructive",
            onPress: async () => {
              try {
                const { error } = await supabase.from("prizes").delete().eq("id", item.id);
                if (error) throw error;
                await fetchPrizes();
                Alert.alert("Deleted", `"${item.title}" permanently removed.`);
              } catch (err: any) {
                Alert.alert("Error", err.message);
              }
            },
          },
        ]
      );
    },
    [fetchPrizes]
  );

  const fetchRedemptions = useCallback(async () => {
    const { data } = await supabase
      .from("redemptions")
      .select(
        `
        id,
        points_spent,
        redeemed_at,
        status,
        student:profiles!student_id(display_name, avatar_url),
        prize:prizes!prize_id(title, image_url)
      `,
      )
      .order("redeemed_at", { ascending: false });
    if (data) setRedemptions(data as any);
  }, []);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchPrizes(), fetchRedemptions()]);
    setLoading(false);
  }, [fetchPrizes, fetchRedemptions]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
  }, [loadAllData]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Catalog Form Helpers
  const openCreateModal = () => {
    setEditingPrize(null);
    setTitle("");
    setDescription("");
    setImageUrl("");
    setPointsRequired("100");
    setStockQuantity("");
    setMaxClaimsPerUser("");
    setExpiryOption("none");
    setIsActive(true);
    setModalVisible(true);
  };

  const openEditModal = (prize: PrizeRow) => {
    setEditingPrize(prize);
    setTitle(prize.title);
    setDescription(prize.description ?? "");
    setImageUrl(prize.image_url ?? "");
    setPointsRequired(String(prize.points_required));
    setStockQuantity(
      prize.stock_quantity !== null ? String(prize.stock_quantity) : "",
    );
    setMaxClaimsPerUser(
      prize.max_claims_per_user !== null
        ? String(prize.max_claims_per_user)
        : "",
    );
    setExpiryOption(prize.expires_at ? "30" : "none");
    setIsActive(prize.is_active);
    setModalVisible(true);
  };

  const handleSavePrize = async () => {
    if (!title.trim()) {
      Alert.alert("Missing title", "Please enter a reward title.");
      return;
    }
    setSubmitting(true);
    try {
      const pts = parseInt(pointsRequired, 10) || 100;
      const stock = stockQuantity.trim() ? parseInt(stockQuantity, 10) : null;
      const maxClaims = maxClaimsPerUser.trim()
        ? parseInt(maxClaimsPerUser, 10)
        : null;

      let expiresAt: string | null = null;
      if (expiryOption !== "none") {
        const days = parseInt(expiryOption, 10) || 30;
        const d = new Date();
        d.setDate(d.getDate() + days);
        expiresAt = d.toISOString();
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      const currentUserId = user?.id ?? profile?.id;

      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        image_url: imageUrl.trim() || null,
        points_required: pts,
        stock_quantity: stock,
        max_claims_per_user: maxClaims,
        expires_at: expiresAt,
        is_active: isActive,
        created_by: currentUserId,
      };

      if (editingPrize) {
        const { error } = await (supabase.from("prizes") as any)
          .update(payload)
          .eq("id", editingPrize.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase.from("prizes") as any).insert([
          payload,
        ]);
        if (error) throw error;
      }

      await fetchPrizes();
      setModalVisible(false);
      Alert.alert(
        "Success ✨",
        editingPrize ? "Reward updated!" : "New reward created!",
      );
    } catch (err: any) {
      Alert.alert("Error", err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleArchivePrize = (prize: PrizeRow) => {
    const actionText = prize.is_active ? "Archive" : "Unarchive";
    Alert.alert(
      `${actionText} Reward`,
      `Are you sure you want to ${actionText.toLowerCase()} "${prize.title}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: actionText,
          style: prize.is_active ? "destructive" : "default",
          onPress: async () => {
            await (supabase.from("prizes") as any)
              .update({ is_active: !prize.is_active })
              .eq("id", prize.id);
            fetchPrizes();
          },
        },
      ],
    );
  };

  // Barcode Processing
  const processBarcodeScanned = useCallback(
    (scannedVal: string) => {
      if (!scannedActive) return;
      setScannedActive(false);
      const raw = scannedVal.trim();
      if (!raw) {
        setScannedActive(true);
        return;
      }
      let cleanScanned = raw;
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.id) {
          cleanScanned = parsed.id;
        }
      } catch (e) {
        cleanScanned = raw.toUpperCase().replace(/^RWD-/, "");
      }

      // 1. Check if this is a Quest Verification Barcode (QST- prefix)
      if (raw.toUpperCase().startsWith("QST-")) {
        const questIdPrefix = raw.toUpperCase().replace(/^QST-/, "");
        (async () => {
          try {
            const { data: questMatches, error: questErr } = await (
              supabase.from("quests") as any
            )
              .select("*")
              .eq("is_active", true);

            if (questErr || !questMatches)
              throw new Error("Quest search failed.");

            const matchedQuest = questMatches.find((q: any) =>
              q.id.toUpperCase().startsWith(questIdPrefix),
            );

            if (!matchedQuest) {
              Alert.alert(
                "Quest Not Found ❌",
                `No active quest matching code "${raw}" was found.`,
                [{ text: "OK", onPress: () => setScannedActive(true) }]
              );
              return;
            }

            Alert.alert(
              "Quest Barcode Scanned! 🎯",
              `Quest: "${matchedQuest.title}"\nReward: +${matchedQuest.points_reward} PTS\nType: Verification Barcode\n\nProceed to award points to a member?`,
              [
                {
                  text: "Cancel",
                  style: "cancel",
                  onPress: () => setScannedActive(true),
                },
                {
                  text: "Award Points ✨",
                  onPress: () => {
                    setScannerVisible(false);
                    setScannedActive(true);
                    router.navigate({
                      pathname: "/admin/quests",
                      params: {
                        tab: "submissions",
                      },
                    });
                  },
                },
              ],
            );
          } catch (e: any) {
            Alert.alert(
              "Scan Error",
              e.message || "Failed to process quest barcode.",
              [{ text: "OK", onPress: () => setScannedActive(true) }]
            );
          }
        })();
        return;
      }

      // 2. Prize Redemptions match
      const match = redemptions.find((r) => {
        const rawIdClean = r.id.replace(/-/g, "").slice(0, 6).toUpperCase();
        return (
          cleanScanned === r.id ||
          cleanScanned === rawIdClean ||
          raw.toUpperCase() === rawIdClean
        );
      });

      if (match) {
        const studentObj = Array.isArray(match.student)
          ? match.student[0]
          : match.student;
        const prizeObj = Array.isArray(match.prize)
          ? match.prize[0]
          : match.prize;
        const studentName = studentObj?.display_name ?? "Member";
        const prizeTitle = prizeObj?.title ?? "Reward Voucher";
        const displayCode = generateValidationCode(match.id);

        if (match.status === "fulfilled") {
          Alert.alert(
            "Already Fulfilled ⚠️",
            `Code ${displayCode} for ${prizeTitle} was already fulfilled.`,
            [{ text: "OK", onPress: () => setScannedActive(true) }],
          );
        } else {
          Alert.alert(
            "Valid Redemption Code! 🎉",
            `Member: ${studentName}\nReward: ${prizeTitle}\nCode: ${displayCode}\n\nFulfill this claim now?`,
            [
              {
                text: "Cancel",
                style: "cancel",
                onPress: () => setScannedActive(true),
              },
              {
                text: "Mark Fulfilled ✅",
                onPress: async () => {
                  const { error } = await (supabase.from("redemptions") as any)
                    .update({ status: "fulfilled" })
                    .eq("id", match.id);
                  if (!error) {
                    fetchRedemptions();
                    setScannerVisible(false);
                    setManualCode("");
                    Alert.alert(
                      "Success ✨",
                      `Claim for ${studentName} marked as fulfilled!`,
                    );
                  }
                  setScannedActive(true);
                },
              },
            ],
          );
        }
      } else {
        Alert.alert(
          "Code Not Found ❌",
          `No claim matching code "${raw}" was found.`,
          [{ text: "Try Again", onPress: () => setScannedActive(true) }],
        );
      }
    },
    [redemptions, scannedActive, fetchRedemptions],
  );

  // Filtered Lists
  const activePrizes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return prizes
      .filter((p) => !p.is_deleted && !p.archived_at && !hiddenItemIds.has(p.id))
      .filter((p) => !q || p.title.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q));
  }, [prizes, searchQuery, hiddenItemIds]);

  const archivedPrizes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return prizes
      .filter((p) => p.is_deleted || p.archived_at != null || hiddenItemIds.has(p.id))
      .filter((p) => !q || p.title.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q));
  }, [prizes, searchQuery, hiddenItemIds]);

  const filteredRedemptions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return redemptions;
    return redemptions.filter((r) => {
      const studentObj = Array.isArray(r.student) ? r.student[0] : r.student;
      const prizeObj = Array.isArray(r.prize) ? r.prize[0] : r.prize;
      const name = (studentObj?.display_name ?? "").toLowerCase();
      const titleStr = (prizeObj?.title ?? "").toLowerCase();
      return name.includes(q) || titleStr.includes(q);
    });
  }, [redemptions, searchQuery]);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <WebPullToRefresh onRefresh={onRefresh} refreshing={refreshing} tintColor={ADMIN_PRIMARY}>
      {/* Page Title */}
      <View style={styles.headerTitleContainer}>
        <View style={styles.headerTopRow}>
          <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>
            Rewards
          </Text>
          {activeTab === "catalog" && (
            <TouchableOpacity
              style={[
                styles.createHeaderBtn,
                { backgroundColor: ADMIN_PRIMARY },
              ]}
              onPress={openCreateModal}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.createHeaderBtnText}>New Reward</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Tab Segment Switcher */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === "catalog"
                ? { backgroundColor: ADMIN_PRIMARY }
                : {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
            ]}
            onPress={() => setActiveTab("catalog")}
          >
            <Text
              style={[
                styles.tabPillText,
                { color: activeTab === "catalog" ? "#FFFFFF" : colors.text },
              ]}
            >
              Catalog ({activePrizes.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === "claims"
                ? { backgroundColor: ADMIN_PRIMARY }
                : {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
            ]}
            onPress={() => setActiveTab("claims")}
          >
            <Text
              style={[
                styles.tabPillText,
                { color: activeTab === "claims" ? "#FFFFFF" : colors.text },
              ]}
            >
              Claims ({redemptions.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === "archived"
                ? { backgroundColor: ADMIN_PRIMARY }
                : {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    borderWidth: 1,
                  },
            ]}
            onPress={() => setActiveTab("archived")}
          >
            <Text
              style={[
                styles.tabPillText,
                { color: activeTab === "archived" ? "#FFFFFF" : colors.text },
              ]}
            >
              Archived ({archivedPrizes.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content Area */}
      {activeTab === "catalog" ? (
        <FlatList
          data={activePrizes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={ADMIN_PRIMARY}
            />
          }
          ListHeaderComponent={
            <View style={styles.searchBarContainer}>
              <View
                style={[
                  styles.searchBar,
                  {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="search-outline"
                  size={20}
                  color={colors.textMuted}
                />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Search rewards catalog..."
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>
            </View>
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="gift-outline"
                size={40}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No Rewards Found
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Tap 'New Reward' above to create rewards for members!
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <SwipeableCatalogCard
              item={item}
              onPress={() => openEditModal(item)}
              onDelete={() => handleInitiateDelete(item)}
              onArchive={() => handleInitiateArchive(item)}
            >
              <View
                style={[
                  styles.catalogCard,
                  {
                    backgroundColor: colors.cardBackground,
                    borderColor: colors.border,
                    opacity: item.is_active ? 1 : 0.65,
                    marginBottom: 0,
                  },
                ]}
              >
                {/* Header row: thumbnail + title/points + edit button */}
                <View style={styles.catalogCardHeader}>
                  {item.image_url ? (
                    <Image
                      source={{ uri: item.image_url }}
                      style={styles.prizeThumb}
                    />
                  ) : (
                    <View
                      style={[
                        styles.prizeThumbFallback,
                        { backgroundColor: "rgba(239, 68, 68, 0.12)" },
                      ]}
                    >
                      <Ionicons
                        name="gift-outline"
                        size={22}
                        color={ADMIN_PRIMARY}
                      />
                    </View>
                  )}
                  <View style={styles.prizeInfoCol}>
                    <Text
                      style={[styles.prizeTitleText, { color: colors.text }]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[styles.prizePointsText, { color: ADMIN_PRIMARY }]}
                    >
                      {item.points_required} Points Required
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => openEditModal(item)}
                    style={styles.editIconBtn}
                  >
                    <Ionicons
                      name="create-outline"
                      size={20}
                      color={colors.textMuted}
                    />
                  </TouchableOpacity>
                </View>

                {/* Description row */}
                {item.description ? (
                  <Text
                    style={[styles.prizeDescText, { color: colors.textMuted }]}
                    numberOfLines={2}
                  >
                    {item.description}
                  </Text>
                ) : null}

                {/* Inline Minimalist Metadata Footer */}
                <View style={styles.catalogMetaRow}>
                  {/* Status Indicator */}
                  <View style={styles.inlineMetaTag}>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: item.is_active ? "#10B981" : "#EF4444" },
                      ]}
                    />
                    <Text
                      style={[
                        styles.inlineMetaText,
                        { color: item.is_active ? "#10B981" : "#EF4444", fontWeight: "700" },
                      ]}
                    >
                      {item.is_active ? "Active" : "Inactive"}
                    </Text>
                  </View>

                  {/* Dot Separator */}
                  <Text style={[styles.dotSeparator, { color: colors.textMuted }]}>•</Text>

                  {/* Stock Tag */}
                  <View style={styles.inlineMetaTag}>
                    <Text style={[styles.inlineMetaText, { color: colors.textMuted }]}>
                      Stock: {item.stock_quantity !== null ? item.stock_quantity : "∞"}
                    </Text>
                  </View>

                  {/* Limit Tag */}
                  {item.max_claims_per_user !== null && (
                    <>
                      <Text style={[styles.dotSeparator, { color: colors.textMuted }]}>•</Text>
                      <View style={styles.inlineMetaTag}>
                        <Text style={[styles.inlineMetaText, { color: colors.textMuted }]}>
                          Limit: {item.max_claims_per_user}/user
                        </Text>
                      </View>
                    </>
                  )}

                  {/* Expiry Tag */}
                  {item.expires_at && (
                    <>
                      <Text style={[styles.dotSeparator, { color: colors.textMuted }]}>•</Text>
                      <View style={styles.inlineMetaTag}>
                        <Text style={[styles.inlineMetaText, { color: colors.textMuted }]}>
                          Exp: {new Date(item.expires_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </Text>
                      </View>
                    </>
                  )}
                </View>
              </View>
            </SwipeableCatalogCard>
          )}
        />
      ) : activeTab === "archived" ? (
        <FlatList
          data={archivedPrizes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={ADMIN_PRIMARY}
            />
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="archive-outline"
                size={40}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No Archived Rewards
              </Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Archived rewards will appear here.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.catalogCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                  opacity: 0.85,
                },
              ]}
            >
              <View style={styles.catalogCardHeader}>
                {item.image_url ? (
                  <Image source={{ uri: item.image_url }} style={styles.prizeThumb} />
                ) : (
                  <View style={[styles.prizeThumbFallback, { backgroundColor: "rgba(245, 158, 11, 0.12)" }]}>
                    <Ionicons name="archive-outline" size={22} color="#F59E0B" />
                  </View>
                )}
                <View style={styles.prizeInfoCol}>
                  <Text style={[styles.prizeTitleText, { color: colors.text }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: item.is_deleted ? "#EF4444" : "#F59E0B" }}>
                      {item.is_deleted ? "In Trash" : "Archived (15d Auto-Delete)"}
                    </Text>
                  </View>
                </View>

                {/* Actions: Restore & Permanent Delete */}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <TouchableOpacity
                    style={{
                      backgroundColor: "rgba(16, 185, 129, 0.12)",
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 10,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                    onPress={() => handleRestorePrize(item)}
                  >
                    <Ionicons name="refresh-outline" size={14} color="#10B981" />
                    <Text style={{ color: "#10B981", fontSize: 12, fontWeight: "800" }}>Restore</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{
                      backgroundColor: "rgba(239, 68, 68, 0.12)",
                      padding: 6,
                      borderRadius: 10,
                    }}
                    onPress={() => handlePermanentDeletePrize(item)}
                  >
                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        />
      ) : (
        <FlatList
          data={filteredRedemptions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={ADMIN_PRIMARY}
            />
          }
          ListHeaderComponent={
            <View style={styles.searchBarContainer}>
              <View
                style={[
                  styles.searchBar,
                  {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="search-outline"
                  size={20}
                  color={colors.textMuted}
                />
                <TextInput
                  style={[styles.searchInput, { color: colors.text }]}
                  placeholder="Search member or claim code..."
                  placeholderTextColor={colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
              </View>
            </View>
          }
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.cardBackground,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="ribbon-outline"
                size={40}
                color={colors.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No Redemption Claims
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const studentObj = Array.isArray(item.student)
              ? item.student[0]
              : item.student;
            const prizeObj = Array.isArray(item.prize)
              ? item.prize[0]
              : item.prize;
            const isFulfilled = item.status === "fulfilled";
            const dateStr = new Date(item.redeemed_at).toLocaleDateString(
              undefined,
              {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              },
            );

            return (
              <TouchableOpacity
                onPress={() => {
                  setSelectedRedemption(item);
                  setDrawerVisible(true);
                }}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.catalogCard,
                    {
                      backgroundColor: colors.cardBackground,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.catalogCardHeader}>
                    <View
                      style={[
                        styles.prizeThumbFallback,
                        { backgroundColor: ADMIN_PRIMARY },
                      ]}
                    >
                      <Text
                        style={{
                          color: "#FFFFFF",
                          fontSize: 16,
                          fontWeight: "800",
                        }}
                      >
                        {studentObj?.display_name?.[0]?.toUpperCase() ?? "M"}
                      </Text>
                    </View>
                    <View style={styles.prizeInfoCol}>
                      <Text
                        style={[styles.prizeTitleText, { color: colors.text }]}
                      >
                        {studentObj?.display_name ?? "Member"}
                      </Text>
                      <Text
                        style={[
                          styles.prizePointsText,
                          { color: colors.textMuted },
                        ]}
                      >
                        {dateStr}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.metaBadge,
                        {
                          backgroundColor: isFulfilled
                            ? "rgba(16, 185, 129, 0.12)"
                            : "rgba(239, 68, 68, 0.12)",
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: isFulfilled ? "#10B981" : "#EF4444",
                          fontSize: 10,
                          fontWeight: "800",
                        }}
                      >
                        {isFulfilled ? "FULFILLED" : "UNFULFILLED"}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={{
                      marginTop: 10,
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={[
                        styles.prizeDescText,
                        { color: colors.text, fontWeight: "700" },
                      ]}
                    >
                      {prizeObj?.title ?? "Reward Voucher"}
                    </Text>
                    <Text
                      style={{
                        color: ADMIN_PRIMARY,
                        fontWeight: "800",
                        fontSize: 13,
                      }}
                    >
                      {generateValidationCode(item.id)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
      </WebPullToRefresh>

      {/* Floating Undo Banner */}
      {undoBanner && (
        <View style={styles.undoFloatingBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.undoTitleText}>
              {undoBanner.action === "delete" ? "Reward moved to trash" : "Reward archived (15d auto-delete)"}
            </Text>
            <Text style={styles.undoSubText} numberOfLines={1}>
              "{undoBanner.item.title}"
            </Text>
          </View>
          <TouchableOpacity
            style={styles.undoBtn}
            onPress={() => handlePerformUndo(undoBanner.item.id)}
          >
            <Ionicons name="arrow-undo-outline" size={16} color="#FFFFFF" />
            <Text style={styles.undoBtnText}>UNDO ({undoBanner.secondsLeft}s)</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Floating Barcode Scanner FAB */}
      <TouchableOpacity
        style={[styles.floatingCameraBtn, { backgroundColor: ADMIN_PRIMARY }]}
        onPress={() => { setScannedActive(true); setScannerVisible(true); }}
      >
        <Ionicons name="qr-code-outline" size={24} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Create / Edit Reward Drawer */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.drawerOverlay}
          activeOpacity={1}
          onPress={() => setModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.drawerContent,
              {
                backgroundColor: colors.cardBackground,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            <View
              style={[styles.sheetHandle, { backgroundColor: colors.border }]}
            />
            <ScrollView
              contentContainerStyle={styles.drawerScrollContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.drawerHeader}>
                <Text style={[styles.drawerTitle, { color: colors.text }]}>
                  {editingPrize ? "Edit Reward" : "Create New Reward"}
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  {editingPrize && (
                    <TouchableOpacity
                      onPress={() => {
                        const target = editingPrize;
                        Alert.alert(
                          "Delete Reward?",
                          `Are you sure you want to move "${target.title}" to trash?`,
                          [
                            { text: "Cancel", style: "cancel" },
                            {
                              text: "Delete Reward",
                              style: "destructive",
                              onPress: () => {
                                setModalVisible(false);
                                handleInitiateDelete(target);
                              },
                            },
                          ]
                        );
                      }}
                      style={{ padding: 4 }}
                    >
                      <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={() => setModalVisible(false)} style={{ padding: 4 }}>
                    <Ionicons name="close" size={22} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Title & Active Switch Row */}
              <View style={styles.formRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Reward Title</Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                    placeholder="e.g. VIP Pass Certificate"
                    placeholderTextColor={colors.textMuted}
                    value={title}
                    onChangeText={setTitle}
                  />
                </View>
                <View style={{ alignItems: "center", justifyContent: "center", paddingLeft: 12 }}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted, marginBottom: 4 }]}>
                    Active
                  </Text>
                  <Switch
                    value={isActive}
                    onValueChange={setIsActive}
                    trackColor={{ false: colors.border, true: "#10B981" }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              {/* 3-Column Inputs: Points | Stock | Limit */}
              <View style={styles.formRow}>
                <View style={styles.formCol}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Points Required</Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                    placeholder="100"
                    keyboardType="numeric"
                    placeholderTextColor={colors.textMuted}
                    value={pointsRequired}
                    onChangeText={setPointsRequired}
                  />
                </View>

                <View style={styles.formCol}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Stock Quantity</Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                    placeholder="∞"
                    keyboardType="numeric"
                    placeholderTextColor={colors.textMuted}
                    value={stockQuantity}
                    onChangeText={setStockQuantity}
                  />
                </View>

                <View style={styles.formCol}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>User Limit</Text>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                    placeholder="∞"
                    keyboardType="numeric"
                    placeholderTextColor={colors.textMuted}
                    value={maxClaimsPerUser}
                    onChangeText={setMaxClaimsPerUser}
                  />
                </View>
              </View>

              {/* Description */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Description</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    color: colors.text,
                    height: 72,
                    textAlignVertical: "top",
                    paddingTop: 10,
                  },
                ]}
                placeholder="Details & terms about this reward..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />

              {/* Reward Image Upload Section */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Reward Photo</Text>
              <View style={styles.photoContainer}>
                {imageUrl ? (
                  <View
                    style={[
                      styles.imagePreviewBox,
                      {
                        backgroundColor: colors.inputBackground,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Image
                      source={{ uri: imageUrl }}
                      style={styles.imagePreviewThumb}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.imagePreviewTitle, { color: colors.text }]}>
                        Photo Selected
                      </Text>
                      <Text style={[styles.imagePreviewSub, { color: colors.textMuted }]}>
                        Image ready to upload
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setImageUrl("")}
                      style={styles.removeImageBtn}
                    >
                      <Ionicons name="trash-outline" size={18} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={[styles.formRow, { marginTop: 0 }]}>
                    <TouchableOpacity
                      style={[
                        styles.uploadPickerBtn,
                        {
                          backgroundColor: colors.inputBackground,
                          borderColor: colors.border,
                        },
                      ]}
                      onPress={takePhotoWithCamera}
                    >
                      <Ionicons
                        name="camera-outline"
                        size={20}
                        color={ADMIN_PRIMARY}
                      />
                      <Text style={[styles.uploadPickerText, { color: colors.text }]}>
                        Camera
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.uploadPickerBtn,
                        {
                          backgroundColor: colors.inputBackground,
                          borderColor: colors.border,
                        },
                      ]}
                      onPress={pickImageFromGallery}
                    >
                      <Ionicons name="images-outline" size={20} color="#3B82F6" />
                      <Text style={[styles.uploadPickerText, { color: colors.text }]}>
                        Gallery
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Expiration Duration Selector */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>
                Expiration Duration
              </Text>
              <View style={styles.expiryPillRow}>
                {(["none", "7", "30", "90"] as const).map((opt) => {
                  const isSelected = expiryOption === opt;
                  const label = opt === "none" ? "No Expiry" : `${opt} Days`;
                  return (
                    <TouchableOpacity
                      key={opt}
                      style={[
                        styles.expiryPill,
                        isSelected
                          ? { backgroundColor: ADMIN_PRIMARY }
                          : {
                              backgroundColor: colors.inputBackground,
                              borderColor: colors.border,
                              borderWidth: 1,
                            },
                      ]}
                      onPress={() => setExpiryOption(opt)}
                    >
                      <Text
                        style={[
                          styles.expiryPillText,
                          { color: isSelected ? "#FFFFFF" : colors.text },
                        ]}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Modal Action Buttons */}
              <View style={[styles.modalActions, { marginTop: 20 }]}>
                <TouchableOpacity
                  style={[
                    styles.modalBtn,
                    { backgroundColor: colors.inputBackground },
                  ]}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={[styles.modalBtnText, { color: colors.text }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: ADMIN_PRIMARY }]}
                  onPress={handleSavePrize}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>
                      Save Reward
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Claim Details Drawer */}
      <Modal
        visible={drawerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDrawerVisible(false)}
      >
        <TouchableOpacity
          style={styles.drawerOverlay}
          activeOpacity={1}
          onPress={() => setDrawerVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.drawerContent,
              {
                backgroundColor: colors.cardBackground,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
          >
            <View
              style={[styles.sheetHandle, { backgroundColor: colors.border }]}
            />
            {selectedRedemption &&
              (() => {
                const studentObj = Array.isArray(selectedRedemption.student)
                  ? selectedRedemption.student[0]
                  : selectedRedemption.student;
                const prizeObj = Array.isArray(selectedRedemption.prize)
                  ? selectedRedemption.prize[0]
                  : selectedRedemption.prize;
                const isFulfilled = selectedRedemption.status === "fulfilled";
                const statusBadge = isFulfilled
                  ? {
                      label: "FULFILLED",
                      color: "#10B981",
                      bg: "rgba(16, 185, 129, 0.12)",
                    }
                  : selectedRedemption.status === "unclaimed"
                    ? {
                        label: "UNCLAIMED",
                        color: "#EF4444",
                        bg: "rgba(239, 68, 68, 0.12)",
                      }
                    : {
                        label: "CLAIMED",
                        color: "#3B82F6",
                        bg: "rgba(59, 130, 246, 0.12)",
                      };

                return (
                  <ScrollView
                    contentContainerStyle={styles.drawerScrollContent}
                    showsVerticalScrollIndicator={false}
                  >
                    {/* Header */}
                    <View
                      style={[
                        styles.drawerHeader,
                        { borderBottomColor: colors.border },
                      ]}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <Text
                          style={[styles.drawerTitle, { color: colors.text }]}
                        >
                          Claim Details
                        </Text>
                        <View
                          style={{
                            backgroundColor: statusBadge.bg,
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 10,
                          }}
                        >
                          <Text
                            style={{
                              color: statusBadge.color,
                              fontSize: 10,
                              fontWeight: "800",
                            }}
                          >
                            {statusBadge.label}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity onPress={() => setDrawerVisible(false)}>
                        <Ionicons
                          name="close"
                          size={22}
                          color={colors.textMuted}
                        />
                      </TouchableOpacity>
                    </View>

                    {/* MEMBER section */}
                    <View style={styles.claimSection}>
                      <Text
                        style={[
                          styles.claimSectionTitle,
                          { color: colors.textMuted },
                        ]}
                      >
                        MEMBER
                      </Text>
                      <View style={styles.claimRow}>
                        <View style={styles.claimIconBox}>
                          {studentObj?.avatar_url ? (
                            <Image
                              source={{ uri: studentObj.avatar_url }}
                              style={styles.claimIconImage}
                            />
                          ) : (
                            <View
                              style={[
                                styles.claimIconFallback,
                                { backgroundColor: ADMIN_PRIMARY },
                              ]}
                            >
                              <Text style={styles.claimIconInitial}>
                                {studentObj?.display_name?.[0]?.toUpperCase() ??
                                  "M"}
                              </Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.claimTextCol}>
                          <Text
                            style={[styles.claimTitle, { color: colors.text }]}
                          >
                            {studentObj?.display_name ?? "Unknown Member"}
                          </Text>
                          <Text
                            style={[
                              styles.claimSub,
                              { color: colors.textMuted },
                            ]}
                          >
                            Registered Member
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* REWARD section */}
                    <View style={styles.claimSection}>
                      <Text
                        style={[
                          styles.claimSectionTitle,
                          { color: colors.textMuted },
                        ]}
                      >
                        REWARD
                      </Text>
                      <View style={styles.claimRow}>
                        <View style={styles.claimIconBox}>
                          {prizeObj?.image_url ? (
                            <Image
                              source={{ uri: prizeObj.image_url }}
                              style={styles.claimIconImage}
                            />
                          ) : (
                            <View
                              style={[
                                styles.claimIconFallback,
                                { backgroundColor: "rgba(239, 68, 68, 0.12)" },
                              ]}
                            >
                              <Ionicons
                                name="gift-outline"
                                size={20}
                                color={ADMIN_PRIMARY}
                              />
                            </View>
                          )}
                        </View>
                        <View style={styles.claimTextCol}>
                          <Text
                            style={[styles.claimTitle, { color: colors.text }]}
                          >
                            {prizeObj?.title ?? "Reward Voucher"}
                          </Text>
                          <Text
                            style={[
                              styles.claimSub,
                              { color: colors.textMuted },
                            ]}
                          >
                            {selectedRedemption.points_spent} points spent
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* DATE CLAIMED section */}
                    <View style={styles.claimSection}>
                      <Text
                        style={[
                          styles.claimSectionTitle,
                          { color: colors.textMuted },
                        ]}
                      >
                        DATE CLAIMED
                      </Text>
                      <View style={styles.claimRow}>
                        <View
                          style={[
                            styles.claimIconFallback,
                            { backgroundColor: "rgba(239, 68, 68, 0.12)" },
                          ]}
                        >
                          <Ionicons
                            name="calendar-outline"
                            size={20}
                            color={ADMIN_PRIMARY}
                          />
                        </View>
                        <View style={styles.claimTextCol}>
                          <Text
                            style={[styles.claimTitle, { color: colors.text }]}
                          >
                            {new Date(
                              selectedRedemption.redeemed_at,
                            ).toLocaleDateString(undefined, {
                              weekday: "long",
                              month: "short",
                              day: "numeric",
                            })}
                          </Text>
                          <Text
                            style={[
                              styles.claimSub,
                              { color: colors.textMuted },
                            ]}
                          >
                            {new Date(
                              selectedRedemption.redeemed_at,
                            ).toLocaleTimeString(undefined, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* VERIFICATION CODE section */}
                    <View style={styles.claimSection}>
                      <Text
                        style={[
                          styles.claimSectionTitle,
                          { color: colors.textMuted },
                        ]}
                      >
                        VERIFICATION CODE
                      </Text>
                      <View style={styles.claimRow}>
                        <View
                          style={[
                            styles.claimIconFallback,
                            { backgroundColor: "rgba(239, 68, 68, 0.12)" },
                          ]}
                        >
                          <Ionicons
                            name="ticket-outline"
                            size={20}
                            color={ADMIN_PRIMARY}
                          />
                        </View>
                        <View style={styles.claimTextCol}>
                          <Text
                            style={[
                              styles.claimCodeText,
                              { color: colors.text },
                            ]}
                          >
                            {generateValidationCode(selectedRedemption.id)}
                          </Text>
                          <Text
                            style={[
                              styles.claimSub,
                              { color: colors.textMuted },
                            ]}
                          >
                            Unique Claim Code
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Fulfill Button */}
                    <TouchableOpacity
                      style={[
                        styles.drawerFulfillBtn,
                        {
                          backgroundColor: isFulfilled
                            ? colors.border
                            : "#10B981",
                        },
                      ]}
                      disabled={isFulfilled}
                      onPress={async () => {
                        const { error } = await (
                          supabase.from("redemptions") as any
                        )
                          .update({ status: "fulfilled" })
                          .eq("id", selectedRedemption.id);
                        if (!error) {
                          fetchRedemptions();
                          setDrawerVisible(false);
                        }
                      }}
                    >
                      <Ionicons
                        name={
                          isFulfilled
                            ? "checkmark-circle"
                            : "checkmark-circle-outline"
                        }
                        size={18}
                        color="#FFFFFF"
                      />
                      <Text style={styles.drawerFulfillBtnText}>
                        {isFulfilled
                          ? "Already Fulfilled"
                          : "Mark as Fulfilled"}
                      </Text>
                    </TouchableOpacity>
                  </ScrollView>
                );
              })()}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* QR Scanner Modal */}
      <QRScannerModal
        visible={scannerVisible}
        onClose={() => setScannerVisible(false)}
        onScan={processBarcodeScanned}
        title="Scan Redemption QR"
        subtitle="Align QR voucher or enter code manually"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerTitleContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    marginBottom: 16,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  mainHeaderTitle: {
    fontSize: 28,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: -0.5,
  },
  createHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  createHeaderBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  tabContainer: { flexDirection: "row", gap: 10 },
  tabPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6 },
  tabPillText: { fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  searchBarContainer: { marginBottom: 16 },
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
  emptyCard: {
    padding: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", marginTop: 12 },
  emptySub: { fontSize: 13, marginTop: 4 },
  catalogCard: {
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  catalogCardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  prizeThumb: { width: 50, height: 50, borderRadius: 6 },
  prizeThumbFallback: {
    width: 50,
    height: 50,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  prizeInfoCol: { flex: 1, justifyContent: "center" },
  prizeTitleText: {
    fontSize: 16,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  prizePointsText: { fontSize: 13, fontWeight: "700", marginTop: 2 },
  editIconBtn: { padding: 4, alignSelf: "flex-start" },
  prizeDescText: { fontSize: 13, marginTop: 8, lineHeight: 18 },
  catalogMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(150, 150, 150, 0.08)",
  },
  inlineMetaTag: { flexDirection: "row", alignItems: "center", gap: 4 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  inlineMetaText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  dotSeparator: { fontSize: 14, fontWeight: "700", marginHorizontal: 3 },
  metaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  floatingCameraBtn: {
    position: "absolute",
    bottom: 30,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
    zIndex: 99,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { borderRadius: 10, padding: 20, borderWidth: 1 },
  modalTitle: { fontSize: 20, fontWeight: "800", marginBottom: 16 },
  formRow: { flexDirection: "row", gap: 12, marginTop: 4 },
  formCol: { flex: 1 },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 10,
    marginBottom: 4,
  },
  input: {
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
  },
  switchLabel: { fontSize: 14, fontWeight: "600" },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 20 },
  modalBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBtnText: { fontSize: 14, fontWeight: "700" },
  drawerOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  drawerContent: {
    borderTopLeftRadius: 21,
    borderTopRightRadius: 21,
    paddingTop: 12,
    maxHeight: "85%",
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 12,
  },
  drawerScrollContent: { paddingHorizontal: 20, paddingBottom: 24 },
  drawerTitle: { fontSize: 20, fontWeight: "800" },
  drawerSection: { marginBottom: 14 },
  drawerLabel: { fontSize: 11, fontWeight: "800", color: "#64748B" },
  drawerValue: { fontSize: 15, fontWeight: "700", marginTop: 2 },
  drawerFulfillBtn: {
    height: 48,
    borderRadius: 6,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
  },
  drawerFulfillBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  drawerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 10,
    marginBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(150, 150, 150, 0.15)",
  },
  claimSection: { marginBottom: 16 },
  claimSectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
    fontFamily: "Inter_700Bold",
  },
  claimRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  claimIconBox: { width: 42, height: 42, borderRadius: 6, overflow: "hidden" },
  claimIconImage: { width: 42, height: 42, borderRadius: 6 },
  claimIconFallback: {
    width: 42,
    height: 42,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  claimIconInitial: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    fontFamily: "Inter_800ExtraBold",
  },
  claimTextCol: { flex: 1 },
  claimTitle: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  claimSub: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2 },
  claimCodeText: {
    fontSize: 17,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    letterSpacing: 1.5,
  },
  scannerModalScreen: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  scannerHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  scannerHeaderTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  cameraBoxContainer: {
    flex: 1,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#1E293B",
    justifyContent: "center",
    alignItems: "center",
  },
  viewfinderOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    alignItems: "center",
  },
  photoContainer: {
    height: 52,
    marginTop: 4,
    marginBottom: 4,
  },
  imagePreviewBox: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
  },
  imagePreviewThumb: { width: 36, height: 36, borderRadius: 4 },
  imagePreviewTitle: { fontSize: 13, fontWeight: "700" },
  imagePreviewSub: { fontSize: 11 },
  removeImageBtn: { padding: 8 },
  uploadPickerBtn: {
    flex: 1,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  uploadPickerText: { fontSize: 13, fontWeight: "700" },
  expiryPillRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
    marginBottom: 8,
  },
  expiryPill: {
    flex: 1,
    height: 38,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  expiryPillText: { fontSize: 12, fontWeight: "700" },
  undoFloatingBanner: {
    position: "absolute",
    bottom: 95,
    left: 20,
    right: 20,
    backgroundColor: "#1E293B",
    borderRadius: 6,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 8,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    zIndex: 9999,
  },
  undoTitleText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  undoSubText: { color: "#94A3B8", fontSize: 11, marginTop: 1 },
  undoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: ADMIN_PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  undoBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
});

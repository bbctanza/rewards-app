import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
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

export default function AdminRewardsScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<"catalog" | "claims">("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Prizes Catalog State
  const [prizes, setPrizes] = useState<PrizeRow[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingPrize, setEditingPrize] = useState<PrizeRow | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [pointsRequired, setPointsRequired] = useState("100");
  const [stockQuantity, setStockQuantity] = useState("");
  const [maxClaimsPerUser, setMaxClaimsPerUser] = useState("");
  const [expiryOption, setExpiryOption] = useState<"none" | "7" | "30" | "90">("none");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const pickImageFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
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
      Alert.alert("Permission Required", "Camera access is needed to take a reward photo.");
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
  const [selectedRedemption, setSelectedRedemption] = useState<RedemptionItem | null>(null);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerVisible, setScannerVisible] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [scannedActive, setScannedActive] = useState(true);

  const generateValidationCode = (id: string): string => {
    const cleanId = id.replace(/-/g, "").slice(0, 6).toUpperCase();
    return `RWD-${cleanId}`;
  };

  const fetchPrizes = useCallback(async () => {
    const { data } = await supabase
      .from("prizes")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setPrizes(data);
  }, []);

  const fetchRedemptions = useCallback(async () => {
    const { data } = await supabase
      .from("redemptions")
      .select(`
        id,
        points_spent,
        redeemed_at,
        status,
        student:profiles!student_id(display_name, avatar_url),
        prize:prizes!prize_id(title, image_url)
      `)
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
    setStockQuantity(prize.stock_quantity !== null ? String(prize.stock_quantity) : "");
    setMaxClaimsPerUser(prize.max_claims_per_user !== null ? String(prize.max_claims_per_user) : "");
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
      const maxClaims = maxClaimsPerUser.trim() ? parseInt(maxClaimsPerUser, 10) : null;

      let expiresAt: string | null = null;
      if (expiryOption !== "none") {
        const days = parseInt(expiryOption, 10) || 30;
        const d = new Date();
        d.setDate(d.getDate() + days);
        expiresAt = d.toISOString();
      }

      const { data: { user } } = await supabase.auth.getUser();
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
        const { error } = await (supabase.from("prizes") as any).update(payload).eq("id", editingPrize.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase.from("prizes") as any).insert([payload]);
        if (error) throw error;
      }

      await fetchPrizes();
      setModalVisible(false);
      Alert.alert("Success ✨", editingPrize ? "Reward updated!" : "New reward created!");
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
      ]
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
      const cleanScanned = raw.toUpperCase().replace(/^RWD-/, "");
      const match = redemptions.find((r) => {
        const rawIdClean = r.id.replace(/-/g, "").slice(0, 6).toUpperCase();
        return cleanScanned === rawIdClean || raw.toUpperCase() === `RWD-${rawIdClean}`;
      });

      if (match) {
        const studentObj = Array.isArray(match.student) ? match.student[0] : match.student;
        const prizeObj = Array.isArray(match.prize) ? match.prize[0] : match.prize;
        const studentName = studentObj?.display_name ?? "Member";
        const prizeTitle = prizeObj?.title ?? "Reward Voucher";
        const displayCode = generateValidationCode(match.id);

        if (match.status === "fulfilled") {
          Alert.alert("Already Fulfilled ⚠️", `Code ${displayCode} for ${prizeTitle} was already fulfilled.`, [
            { text: "OK", onPress: () => setScannedActive(true) },
          ]);
        } else {
          Alert.alert(
            "Valid Redemption Code! 🎉",
            `Member: ${studentName}\nReward: ${prizeTitle}\nCode: ${displayCode}\n\nFulfill this claim now?`,
            [
              { text: "Cancel", style: "cancel", onPress: () => setScannedActive(true) },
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
                    Alert.alert("Success ✨", `Claim for ${studentName} marked as fulfilled!`);
                  }
                  setScannedActive(true);
                },
              },
            ]
          );
        }
      } else {
        Alert.alert("Code Not Found ❌", `No claim matching code "${raw}" was found.`, [
          { text: "Try Again", onPress: () => setScannedActive(true) },
        ]);
      }
    },
    [redemptions, scannedActive, fetchRedemptions]
  );

  // Filtered Lists
  const filteredPrizes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return prizes;
    return prizes.filter((p) => p.title.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q));
  }, [prizes, searchQuery]);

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
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Page Title */}
      <View style={styles.headerTitleContainer}>
        <View style={styles.headerTopRow}>
          <Text style={[styles.mainHeaderTitle, { color: colors.text }]}>Rewards</Text>
          {activeTab === "catalog" && (
            <TouchableOpacity
              style={[styles.createHeaderBtn, { backgroundColor: ADMIN_PRIMARY }]}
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
                : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
            ]}
            onPress={() => setActiveTab("catalog")}
          >
            <Text style={[styles.tabPillText, { color: activeTab === "catalog" ? "#FFFFFF" : colors.text }]}>
              Catalog ({prizes.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabPill,
              activeTab === "claims"
                ? { backgroundColor: ADMIN_PRIMARY }
                : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
            ]}
            onPress={() => setActiveTab("claims")}
          >
            <Text style={[styles.tabPillText, { color: activeTab === "claims" ? "#FFFFFF" : colors.text }]}>
              Claims ({redemptions.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Content Area */}
      {activeTab === "catalog" ? (
        <FlatList
          data={filteredPrizes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ADMIN_PRIMARY} />}
          ListHeaderComponent={
            <View style={styles.searchBarContainer}>
              <View style={[styles.searchBar, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                <Ionicons name="search-outline" size={20} color={colors.textMuted} />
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
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="gift-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Rewards Found</Text>
              <Text style={[styles.emptySub, { color: colors.textMuted }]}>
                Tap 'New Reward' above to create rewards for members!
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              onPress={() => openEditModal(item)}
              onLongPress={() => handleToggleArchivePrize(item)}
              activeOpacity={0.8}
            >
              <View style={[styles.catalogCard, { backgroundColor: colors.cardBackground, borderColor: colors.border, opacity: item.is_active ? 1 : 0.6 }]}>
                {/* Header row: thumbnail + title/points + edit button */}
                <View style={styles.catalogCardHeader}>
                  {item.image_url ? (
                    <Image source={{ uri: item.image_url }} style={styles.prizeThumb} />
                  ) : (
                    <View style={[styles.prizeThumbFallback, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                      <Ionicons name="gift-outline" size={22} color={ADMIN_PRIMARY} />
                    </View>
                  )}
                  <View style={styles.prizeInfoCol}>
                    <Text style={[styles.prizeTitleText, { color: colors.text }]}>{item.title}</Text>
                    <Text style={[styles.prizePointsText, { color: ADMIN_PRIMARY }]}>
                      {item.points_required} Points Required
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => openEditModal(item)} style={styles.editIconBtn}>
                    <Ionicons name="create-outline" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {/* Description row */}
                {item.description ? (
                  <Text style={[styles.prizeDescText, { color: colors.textMuted }]} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}

                {/* Status + stock chips */}
                <View style={styles.catalogMetaRow}>
                  <View style={[styles.metaBadge, { backgroundColor: item.is_active ? "rgba(16, 185, 129, 0.12)" : "rgba(239, 68, 68, 0.12)" }]}>
                    <Text style={{ color: item.is_active ? "#10B981" : "#EF4444", fontSize: 10, fontWeight: "800" }}>
                      {item.is_active ? "ACTIVE" : "INACTIVE"}
                    </Text>
                  </View>

                  <View style={[styles.metaBadge, { backgroundColor: "rgba(59, 130, 246, 0.12)" }]}>
                    <Text style={{ color: "#3B82F6", fontSize: 10, fontWeight: "800" }}>
                      STOCK: {item.stock_quantity !== null ? item.stock_quantity : "∞"}
                    </Text>
                  </View>

                  {item.max_claims_per_user !== null && (
                    <View style={[styles.metaBadge, { backgroundColor: "rgba(139, 92, 246, 0.12)" }]}>
                      <Text style={{ color: "#8B5CF6", fontSize: 10, fontWeight: "800" }}>
                        LIMIT: {item.max_claims_per_user}/user
                      </Text>
                    </View>
                  )}

                  {item.expires_at && (
                    <View style={[styles.metaBadge, { backgroundColor: "rgba(245, 158, 11, 0.12)" }]}>
                      <Text style={{ color: "#F59E0B", fontSize: 10, fontWeight: "800" }}>
                        EXP: {new Date(item.expires_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      ) : (
        <FlatList
          data={filteredRedemptions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ADMIN_PRIMARY} />}
          ListHeaderComponent={
            <View style={styles.searchBarContainer}>
              <View style={[styles.searchBar, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                <Ionicons name="search-outline" size={20} color={colors.textMuted} />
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
            <View style={[styles.emptyCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
              <Ionicons name="ribbon-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Redemption Claims</Text>
            </View>
          }
          renderItem={({ item }) => {
            const studentObj = Array.isArray(item.student) ? item.student[0] : item.student;
            const prizeObj = Array.isArray(item.prize) ? item.prize[0] : item.prize;
            const isFulfilled = item.status === "fulfilled";
            const dateStr = new Date(item.redeemed_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });

            return (
              <TouchableOpacity
                onPress={() => {
                  setSelectedRedemption(item);
                  setDrawerVisible(true);
                }}
                activeOpacity={0.7}
              >
                <View style={[styles.catalogCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                  <View style={styles.catalogCardHeader}>
                    <View style={[styles.prizeThumbFallback, { backgroundColor: ADMIN_PRIMARY }]}>
                      <Text style={{ color: "#FFFFFF", fontSize: 16, fontWeight: "800" }}>
                        {studentObj?.display_name?.[0]?.toUpperCase() ?? "M"}
                      </Text>
                    </View>
                    <View style={styles.prizeInfoCol}>
                      <Text style={[styles.prizeTitleText, { color: colors.text }]}>
                        {studentObj?.display_name ?? "Member"}
                      </Text>
                      <Text style={[styles.prizePointsText, { color: colors.textMuted }]}>{dateStr}</Text>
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

                  <View style={{ marginTop: 10, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={[styles.prizeDescText, { color: colors.text, fontWeight: "700" }]}>
                      {prizeObj?.title ?? "Reward Voucher"}
                    </Text>
                    <Text style={{ color: ADMIN_PRIMARY, fontWeight: "800", fontSize: 13 }}>
                      {generateValidationCode(item.id)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Floating Barcode Scanner FAB */}
      <TouchableOpacity
        style={[styles.floatingCameraBtn, { backgroundColor: ADMIN_PRIMARY }]}
        onPress={() => setScannerVisible(true)}
      >
        <Ionicons name="barcode-outline" size={24} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Create / Edit Reward Drawer */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <TouchableOpacity style={styles.drawerOverlay} activeOpacity={1} onPress={() => setModalVisible(false)}>
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.drawerContent, { backgroundColor: colors.cardBackground, paddingBottom: Math.max(insets.bottom, 16) }]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <ScrollView contentContainerStyle={styles.drawerScrollContent} showsVerticalScrollIndicator={false}>
              <View style={styles.drawerHeader}>
                <Text style={[styles.drawerTitle, { color: colors.text }]}>
                  {editingPrize ? "Edit Reward" : "Create New Reward"}
                </Text>
                <TouchableOpacity onPress={() => setModalVisible(false)}>
                  <Ionicons name="close" size={22} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Reward Title</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="e.g. Starbucks Gift Certificate"
                placeholderTextColor={colors.textMuted}
                value={title}
                onChangeText={setTitle}
              />

              {/* Points Required & Stock Quantity Row */}
              <View style={styles.formRow}>
                <View style={styles.formCol}>
                  <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Points Required</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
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
                    style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                    placeholder="∞ (Unlimited)"
                    keyboardType="numeric"
                    placeholderTextColor={colors.textMuted}
                    value={stockQuantity}
                    onChangeText={setStockQuantity}
                  />
                </View>
              </View>

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Description</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text, height: 80, textAlignVertical: "top", paddingTop: 10 }]}
                placeholder="Details & terms about this reward..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                value={description}
                onChangeText={setDescription}
              />

              {/* Reward Image Upload Section */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Reward Photo</Text>
              {imageUrl ? (
                <View style={[styles.imagePreviewBox, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}>
                  <Image source={{ uri: imageUrl }} style={styles.imagePreviewThumb} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.imagePreviewTitle, { color: colors.text }]}>Photo Selected</Text>
                    <Text style={[styles.imagePreviewSub, { color: colors.textMuted }]}>Image ready to upload</Text>
                  </View>
                  <TouchableOpacity onPress={() => setImageUrl("")} style={styles.removeImageBtn}>
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.formRow}>
                  <TouchableOpacity
                    style={[styles.uploadPickerBtn, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}
                    onPress={takePhotoWithCamera}
                  >
                    <Ionicons name="camera-outline" size={20} color={ADMIN_PRIMARY} />
                    <Text style={[styles.uploadPickerText, { color: colors.text }]}>Camera</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.uploadPickerBtn, { backgroundColor: colors.inputBackground, borderColor: colors.border }]}
                    onPress={pickImageFromGallery}
                  >
                    <Ionicons name="images-outline" size={20} color="#3B82F6" />
                    <Text style={[styles.uploadPickerText, { color: colors.text }]}>Gallery</Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Max Claims Per Member (Leave blank for No Limit)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.inputBackground, borderColor: colors.border, color: colors.text }]}
                placeholder="e.g. 1"
                keyboardType="numeric"
                placeholderTextColor={colors.textMuted}
                value={maxClaimsPerUser}
                onChangeText={setMaxClaimsPerUser}
              />

              {/* Compact Expiration Pill Selector */}
              <Text style={[styles.inputLabel, { color: colors.textMuted }]}>Expiration Duration</Text>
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
                          : { backgroundColor: colors.inputBackground, borderColor: colors.border, borderWidth: 1 },
                      ]}
                      onPress={() => setExpiryOption(opt)}
                    >
                      <Text style={[styles.expiryPillText, { color: isSelected ? "#FFFFFF" : colors.text }]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Modal Action Buttons */}

              <View style={[styles.modalActions, { marginTop: 24 }]}>
                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: colors.inputBackground }]}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalBtn, { backgroundColor: ADMIN_PRIMARY }]}
                  onPress={handleSavePrize}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.modalBtnText, { color: "#FFFFFF" }]}>Save Reward</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Claim Details Drawer */}
      <Modal visible={drawerVisible} transparent animationType="slide" onRequestClose={() => setDrawerVisible(false)}>
        <TouchableOpacity style={styles.drawerOverlay} activeOpacity={1} onPress={() => setDrawerVisible(false)}>
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.drawerContent, { backgroundColor: colors.cardBackground, paddingBottom: Math.max(insets.bottom, 16) }]}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            {selectedRedemption && (() => {
              const studentObj = Array.isArray(selectedRedemption.student)
                ? selectedRedemption.student[0]
                : selectedRedemption.student;
              const prizeObj = Array.isArray(selectedRedemption.prize)
                ? selectedRedemption.prize[0]
                : selectedRedemption.prize;
              const isFulfilled = selectedRedemption.status === "fulfilled";
              const statusBadge = isFulfilled
                ? { label: "FULFILLED", color: "#10B981", bg: "rgba(16, 185, 129, 0.12)" }
                : selectedRedemption.status === "unclaimed"
                ? { label: "UNCLAIMED", color: "#EF4444", bg: "rgba(239, 68, 68, 0.12)" }
                : { label: "CLAIMED", color: "#3B82F6", bg: "rgba(59, 130, 246, 0.12)" };

              return (
                <ScrollView contentContainerStyle={styles.drawerScrollContent} showsVerticalScrollIndicator={false}>
                  {/* Header */}
                  <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Text style={[styles.drawerTitle, { color: colors.text }]}>Claim Details</Text>
                      <View style={{ backgroundColor: statusBadge.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                        <Text style={{ color: statusBadge.color, fontSize: 10, fontWeight: "800" }}>{statusBadge.label}</Text>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => setDrawerVisible(false)}>
                      <Ionicons name="close" size={22} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {/* MEMBER section */}
                  <View style={styles.claimSection}>
                    <Text style={[styles.claimSectionTitle, { color: colors.textMuted }]}>MEMBER</Text>
                    <View style={styles.claimRow}>
                      <View style={styles.claimIconBox}>
                        {studentObj?.avatar_url ? (
                          <Image source={{ uri: studentObj.avatar_url }} style={styles.claimIconImage} />
                        ) : (
                          <View style={[styles.claimIconFallback, { backgroundColor: ADMIN_PRIMARY }]}>
                            <Text style={styles.claimIconInitial}>
                              {studentObj?.display_name?.[0]?.toUpperCase() ?? "M"}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.claimTextCol}>
                        <Text style={[styles.claimTitle, { color: colors.text }]}>
                          {studentObj?.display_name ?? "Unknown Member"}
                        </Text>
                        <Text style={[styles.claimSub, { color: colors.textMuted }]}>Registered Member</Text>
                      </View>
                    </View>
                  </View>

                  {/* REWARD section */}
                  <View style={styles.claimSection}>
                    <Text style={[styles.claimSectionTitle, { color: colors.textMuted }]}>REWARD</Text>
                    <View style={styles.claimRow}>
                      <View style={styles.claimIconBox}>
                        {prizeObj?.image_url ? (
                          <Image source={{ uri: prizeObj.image_url }} style={styles.claimIconImage} />
                        ) : (
                          <View style={[styles.claimIconFallback, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                            <Ionicons name="gift-outline" size={20} color={ADMIN_PRIMARY} />
                          </View>
                        )}
                      </View>
                      <View style={styles.claimTextCol}>
                        <Text style={[styles.claimTitle, { color: colors.text }]}>
                          {prizeObj?.title ?? "Reward Voucher"}
                        </Text>
                        <Text style={[styles.claimSub, { color: colors.textMuted }]}>
                          {selectedRedemption.points_spent} points spent
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* DATE CLAIMED section */}
                  <View style={styles.claimSection}>
                    <Text style={[styles.claimSectionTitle, { color: colors.textMuted }]}>DATE CLAIMED</Text>
                    <View style={styles.claimRow}>
                      <View style={[styles.claimIconFallback, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                        <Ionicons name="calendar-outline" size={20} color={ADMIN_PRIMARY} />
                      </View>
                      <View style={styles.claimTextCol}>
                        <Text style={[styles.claimTitle, { color: colors.text }]}>
                          {new Date(selectedRedemption.redeemed_at).toLocaleDateString(undefined, {
                            weekday: "long", month: "short", day: "numeric",
                          })}
                        </Text>
                        <Text style={[styles.claimSub, { color: colors.textMuted }]}>
                          {new Date(selectedRedemption.redeemed_at).toLocaleTimeString(undefined, {
                            hour: "2-digit", minute: "2-digit",
                          })}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* VERIFICATION CODE section */}
                  <View style={styles.claimSection}>
                    <Text style={[styles.claimSectionTitle, { color: colors.textMuted }]}>VERIFICATION CODE</Text>
                    <View style={styles.claimRow}>
                      <View style={[styles.claimIconFallback, { backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                        <Ionicons name="ticket-outline" size={20} color={ADMIN_PRIMARY} />
                      </View>
                      <View style={styles.claimTextCol}>
                        <Text style={[styles.claimCodeText, { color: colors.text }]}>
                          {generateValidationCode(selectedRedemption.id)}
                        </Text>
                        <Text style={[styles.claimSub, { color: colors.textMuted }]}>Unique Claim Code</Text>
                      </View>
                    </View>
                  </View>

                  {/* Fulfill Button */}
                  <TouchableOpacity
                    style={[
                      styles.drawerFulfillBtn,
                      { backgroundColor: isFulfilled ? colors.border : "#10B981" },
                    ]}
                    disabled={isFulfilled}
                    onPress={async () => {
                      const { error } = await (supabase.from("redemptions") as any)
                        .update({ status: "fulfilled" })
                        .eq("id", selectedRedemption.id);
                      if (!error) {
                        fetchRedemptions();
                        setDrawerVisible(false);
                      }
                    }}
                  >
                    <Ionicons
                      name={isFulfilled ? "checkmark-circle" : "checkmark-circle-outline"}
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.drawerFulfillBtnText}>
                      {isFulfilled ? "Already Fulfilled" : "Mark as Fulfilled"}
                    </Text>
                  </TouchableOpacity>
                </ScrollView>
              );
            })()}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Barcode Scanner Modal */}
      <Modal visible={scannerVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setScannerVisible(false)}>
        <SafeAreaView style={[styles.scannerModalScreen, { backgroundColor: "#0F172A" }]}>
          <View style={styles.scannerHeaderRow}>
            <Text style={styles.scannerHeaderTitle}>Scan Redemption Barcode</Text>
            <TouchableOpacity onPress={() => setScannerVisible(false)}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.cameraBoxContainer}>
            {permission?.granted ? (
              <>
                <CameraView
                  style={StyleSheet.absoluteFill}
                  barcodeScannerSettings={{ barcodeTypes: ["qr", "code128", "code39", "ean13"] }}
                  onBarcodeScanned={(result) => result?.data && processBarcodeScanned(result.data)}
                />
                <View style={styles.viewfinderOverlay}>
                  <Text style={{ color: "#FFFFFF" }}>Align barcode in frame</Text>
                </View>
              </>
            ) : (
              <TouchableOpacity style={[styles.createHeaderBtn, { backgroundColor: ADMIN_PRIMARY }]} onPress={requestPermission}>
                <Text style={styles.createHeaderBtnText}>Grant Camera Permission</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={{ paddingVertical: 16 }}>
            <TextInput
              style={[styles.input, { backgroundColor: "#1E293B", color: "#FFFFFF" }]}
              placeholder="Or enter code (e.g. RWD-5D2310)..."
              placeholderTextColor="#64748B"
              value={manualCode}
              onChangeText={setManualCode}
            />
            <TouchableOpacity
              style={[styles.createHeaderBtn, { backgroundColor: ADMIN_PRIMARY, marginTop: 10, height: 44 }]}
              onPress={() => processBarcodeScanned(manualCode)}
            >
              <Text style={styles.createHeaderBtnText}>Submit Code</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerTitleContainer: { paddingHorizontal: 20, paddingTop: 16, marginBottom: 16 },
  headerTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  mainHeaderTitle: { fontSize: 28, fontWeight: "800", fontFamily: "Inter_800ExtraBold" },
  createHeaderBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  createHeaderBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  tabContainer: { flexDirection: "row", gap: 10 },
  tabPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  tabPillText: { fontSize: 13, fontWeight: "700", fontFamily: "Inter_700Bold" },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  searchBarContainer: { marginBottom: 16 },
  searchBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderWidth: 1.5, gap: 10 },
  searchInput: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium", padding: 0 },
  emptyCard: { padding: 32, borderRadius: 24, borderWidth: 1, alignItems: "center" },
  emptyTitle: { fontSize: 17, fontWeight: "800", marginTop: 12 },
  emptySub: { fontSize: 13, marginTop: 4, textAlign: "center" },
  catalogCard: { borderRadius: 20, padding: 16, borderWidth: 1, marginBottom: 12 },
  catalogCardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  prizeThumb: { width: 44, height: 44, borderRadius: 12 },
  prizeThumbFallback: { width: 44, height: 44, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  prizeInfoCol: { flex: 1 },
  prizeTitleText: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  prizePointsText: { fontSize: 13, fontWeight: "700", marginTop: 2 },
  editIconBtn: { padding: 4 },
  prizeDescText: { fontSize: 13, marginTop: 8 },
  catalogMetaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  metaBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  metaText: { fontSize: 12 },
  floatingCameraBtn: { position: "absolute", bottom: 30, right: 20, width: 56, height: 56, borderRadius: 28, justifyContent: "center", alignItems: "center", elevation: 6 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 20 },
  modalCard: { borderRadius: 24, padding: 20, borderWidth: 1 },
  modalTitle: { fontSize: 20, fontWeight: "800", marginBottom: 16 },
  formRow: { flexDirection: "row", gap: 12, marginTop: 4 },
  formCol: { flex: 1 },
  inputLabel: { fontSize: 12, fontWeight: "700", marginTop: 10, marginBottom: 4 },
  input: { height: 46, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 14 },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 14 },
  switchLabel: { fontSize: 14, fontWeight: "600" },
  modalActions: { flexDirection: "row", gap: 10, marginTop: 20 },
  modalBtn: { flex: 1, height: 46, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  modalBtnText: { fontSize: 14, fontWeight: "700" },
  drawerOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  drawerContent: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 12, maxHeight: "85%" },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 12 },
  drawerScrollContent: { paddingHorizontal: 20, paddingBottom: 24 },
  drawerTitle: { fontSize: 20, fontWeight: "800" },
  drawerSection: { marginBottom: 14 },
  drawerLabel: { fontSize: 11, fontWeight: "800", color: "#64748B" },
  drawerValue: { fontSize: 15, fontWeight: "700", marginTop: 2 },
  drawerFulfillBtn: { height: 48, borderRadius: 14, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 16 },
  drawerFulfillBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  drawerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 12, marginBottom: 14, borderBottomWidth: 1 },
  claimSection: { marginBottom: 16 },
  claimSectionTitle: { fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8, fontFamily: "Inter_700Bold" },
  claimRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  claimIconBox: { width: 42, height: 42, borderRadius: 14, overflow: "hidden" },
  claimIconImage: { width: 42, height: 42, borderRadius: 14 },
  claimIconFallback: { width: 42, height: 42, borderRadius: 14, justifyContent: "center", alignItems: "center" },
  claimIconInitial: { fontSize: 18, fontWeight: "800", color: "#FFFFFF", fontFamily: "Inter_800ExtraBold" },
  claimTextCol: { flex: 1 },
  claimTitle: { fontSize: 15, fontWeight: "700", fontFamily: "Inter_700Bold" },
  claimSub: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2 },
  claimCodeText: { fontSize: 17, fontWeight: "800", fontFamily: "Inter_800ExtraBold", letterSpacing: 1.5 },
  scannerModalScreen: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  scannerHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  scannerHeaderTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "800" },
  cameraBoxContainer: { flex: 1, borderRadius: 24, overflow: "hidden", backgroundColor: "#1E293B", justifyContent: "center", alignItems: "center" },
  viewfinderOverlay: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", alignItems: "center" },
  imagePreviewBox: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 16, borderWidth: 1 },
  imagePreviewThumb: { width: 44, height: 44, borderRadius: 10 },
  imagePreviewTitle: { fontSize: 13, fontWeight: "700" },
  imagePreviewSub: { fontSize: 11 },
  removeImageBtn: { padding: 8 },
  uploadPickerBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: 14, borderWidth: 1 },
  uploadPickerText: { fontSize: 13, fontWeight: "700" },
  expiryPillRow: { flexDirection: "row", gap: 8, marginTop: 4, marginBottom: 8 },
  expiryPill: { flex: 1, height: 38, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  expiryPillText: { fontSize: 12, fontWeight: "700" },
});

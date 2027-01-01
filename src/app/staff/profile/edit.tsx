import { backOrReplace } from "@/utils/back-navigation";
import { BottomSheetDrawer } from "@/components/ui/bottom-sheet-drawer";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";
import { Alert } from "@/utils/alert";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const STAFF_PRIMARY = "#3B82F6";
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

export default function StaffProfileEditScreen() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const colors = useTheme();

  const [displayName, setDisplayName] = useState(profile?.display_name || "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || "");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleTakePhoto = async () => {
    setPickerOpen(false);
    await new Promise((resolve) => setTimeout(resolve, 150));
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "Camera permission is required to take a photo.",
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          setAvatarUrl(
            `data:${asset.mimeType || "image/jpeg"};base64,${asset.base64}`,
          );
        } else if (asset.uri) {
          setAvatarUrl(asset.uri);
        }
      }
    } catch (e: any) {
      Alert.alert("Error taking photo", e.message);
    }
  };

  const handlePickDeviceImage = async () => {
    setPickerOpen(false);
    await new Promise((resolve) => setTimeout(resolve, 150));
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Camera roll permission is required.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          setAvatarUrl(
            `data:${asset.mimeType || "image/jpeg"};base64,${asset.base64}`,
          );
        } else if (asset.uri) {
          setAvatarUrl(asset.uri);
        }
      }
    } catch (e: any) {
      Alert.alert("Error selecting image", e.message);
    }
  };

  const handleSave = async () => {
    if (!displayName.trim()) {
      Alert.alert("Validation Error", "Display name cannot be empty.");
      return;
    }
    try {
      setSaving(true);
      const { error } = await (supabase.from("profiles") as any)
        .update({
          display_name: displayName.trim(),
          avatar_url: avatarUrl.trim() || null,
        })
        .eq("id", profile?.id || "");
      if (error) throw error;
      await refreshProfile();
      Alert.alert("Success", "Your profile details have been updated.");
    } catch (err: any) {
      Alert.alert("Update Failed", err.message ?? "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.backBtn}
          onPress={() => backOrReplace(router, "/staff/profile")}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Edit Profile
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.cardBackground,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Profile Picture
          </Text>
          <View style={styles.avatarContainer}>
            <TouchableOpacity
              style={styles.avatarTouch}
              onPress={() => setPickerOpen(true)}
              activeOpacity={0.8}
            >
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
              ) : (
                <View
                  style={[
                    styles.avatarFallback,
                    {
                      backgroundColor: getAvatarBgColor(
                        displayName || profile?.id,
                      ),
                    },
                  ]}
                >
                  <Text style={styles.avatarInitial}>
                    {displayName ? displayName[0].toUpperCase() : "S"}
                  </Text>
                </View>
              )}
              <View
                style={[
                  styles.cameraBadge,
                  {
                    backgroundColor: STAFF_PRIMARY,
                    borderColor: colors.background,
                  },
                ]}
              >
                <Ionicons name="camera" size={16} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
            <View style={styles.photoActionsRow}>
              <TouchableOpacity
                style={[
                  styles.pickDeviceBtn,
                  { backgroundColor: "rgba(59, 130, 246, 0.12)" },
                ]}
                onPress={handleTakePhoto}
              >
                <Ionicons
                  name="camera-outline"
                  size={18}
                  color={STAFF_PRIMARY}
                />
                <Text style={[styles.pickDeviceText, { color: STAFF_PRIMARY }]}>
                  Take Photo
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.pickDeviceBtn,
                  { backgroundColor: "rgba(59, 130, 246, 0.12)" },
                ]}
                onPress={handlePickDeviceImage}
              >
                <Ionicons
                  name="image-outline"
                  size={18}
                  color={STAFF_PRIMARY}
                />
                <Text style={[styles.pickDeviceText, { color: STAFF_PRIMARY }]}>
                  Gallery
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <Text style={[styles.subLabel, { color: colors.textMuted }]}>
            Display Name
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Enter display name..."
            placeholderTextColor={colors.textMuted}
          />
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: STAFF_PRIMARY }]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>Save Profile Changes</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <BottomSheetDrawer
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
      >
        <View style={styles.sheet}>
          <Text
            style={[styles.cardTitle, { color: colors.text, marginBottom: 4 }]}
          >
            Profile Picture
          </Text>
          <TouchableOpacity
            style={[
              styles.sheetOption,
              { backgroundColor: colors.inputBackground },
            ]}
            onPress={handleTakePhoto}
          >
            <Ionicons name="camera-outline" size={20} color={STAFF_PRIMARY} />
            <Text style={[styles.sheetOptionText, { color: colors.text }]}>
              Take Photo
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.sheetOption,
              { backgroundColor: colors.inputBackground },
            ]}
            onPress={handlePickDeviceImage}
          >
            <Ionicons name="image-outline" size={20} color={STAFF_PRIMARY} />
            <Text style={[styles.sheetOptionText, { color: colors.text }]}>
              Choose from Gallery
            </Text>
          </TouchableOpacity>
        </View>
      </BottomSheetDrawer>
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
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 16,
  },
  card: { borderRadius: 10, padding: 20, borderWidth: 1 },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    marginBottom: 16,
  },
  avatarContainer: { alignItems: "center", marginBottom: 20 },
  avatarTouch: { position: "relative", marginBottom: 12 },
  avatarImage: { width: 96, height: 96, borderRadius: 9999 },
  avatarFallback: {
    width: 96,
    height: 96,
    borderRadius: 9999,
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitial: {
    fontSize: 38,
    fontWeight: "800",
    fontFamily: "Inter_800ExtraBold",
    color: "#FFFFFF",
  },
  cameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 12,
    borderWidth: 2.5,
    justifyContent: "center",
    alignItems: "center",
  },
  photoActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pickDeviceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  pickDeviceText: {
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
  },
  sheet: {
    gap: 10,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    height: 52,
    borderRadius: 10,
  },
  sheetOptionText: {
    fontSize: 15,
    fontWeight: "600",
    fontFamily: "Inter_600SemiBold",
  },
  subLabel: {
    fontSize: 13,
    fontWeight: "700",
    fontFamily: "Inter_700Bold",
    marginBottom: 8,
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    marginBottom: 16,
  },
  saveBtn: {
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontFamily: "Inter_700Bold",
    fontSize: 15,
  },
});

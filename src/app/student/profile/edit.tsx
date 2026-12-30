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
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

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

export default function ProfileEditScreen() {
  const router = useRouter();
  const { profile, user, refreshProfile } = useAuth();
  const colors = useTheme();

  const [displayName, setDisplayName] = useState(profile?.display_name || "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || "");
  const [saving, setSaving] = useState(false);

  // Pick image from device library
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
        setAvatarUrl(result.assets[0].uri);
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
      Alert.alert(
        "Success",
        "Your profile details and picture have been updated.",
      );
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
      {/* Header Bar */}
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Profile & QR Code
        </Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Picture & Display Name Card */}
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

          {/* Avatar Preview */}
          <View style={styles.avatarContainer}>
            <TouchableOpacity
              style={styles.avatarTouch}
              onPress={handlePickDeviceImage}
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
                        displayName || user?.id,
                      ),
                    },
                  ]}
                >
                  <Text style={styles.avatarInitial}>
                    {displayName ? displayName[0].toUpperCase() : "M"}
                  </Text>
                </View>
              )}
              <View
                style={[
                  styles.cameraBadge,
                  {
                    backgroundColor: colors.primary,
                    borderColor: colors.background,
                  },
                ]}
              >
                <Ionicons name="camera" size={16} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.pickDeviceBtn,
                { backgroundColor: `${colors.primary}1F` },
              ]}
              onPress={handlePickDeviceImage}
            >
              <Ionicons name="image-outline" size={18} color={colors.primary} />
              <Text style={[styles.pickDeviceText, { color: colors.primary }]}>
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
            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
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

        {/* Member QR Code Card (Hidden from main profile view) */}
        <View
          style={[
            styles.card,
            styles.qrCard,
            {
              backgroundColor: colors.cardBackground,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Member Identification QR Code
          </Text>
          <Text style={[styles.qrSub, { color: colors.textMuted }]}>
            Show this QR code to staff members to receive points instantly
          </Text>

          <View style={styles.qrWrapper}>
            {profile?.id ? (
              <QRCode
                value={JSON.stringify({
                  id: profile.id,
                  name: profile.display_name,
                  type: "rewards_student_id",
                })}
                size={180}
                backgroundColor="#FFFFFF"
                color="#0F172A"
              />
            ) : null}
          </View>

          <Text style={[styles.qrCodeId, { color: colors.textMuted }]}>
            Member ID: {profile?.id}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
    gap: 16,
  },
  card: {
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 16,
  },
  avatarContainer: {
    alignItems: "center",
    marginBottom: 20,
  },
  avatarTouch: {
    position: "relative",
    marginBottom: 12,
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: 9999,
  },
  avatarFallback: {
    width: 96,
    height: 96,
    borderRadius: 9999,
    backgroundColor: "#F59E0B",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarInitial: {
    fontSize: 38,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  cameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 12,
    backgroundColor: "#F59E0B",
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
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
  },
  subLabel: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 8,
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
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
    fontSize: 15,
  },
  qrCard: {
    alignItems: "center",
  },
  qrSub: {
    fontSize: 13,
    textAlign: "center",
    marginBottom: 20,
  },
  qrWrapper: {
    padding: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    marginBottom: 12,
  },
  qrCodeId: {
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
});

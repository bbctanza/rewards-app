import { FloatingInput } from "@/components/ui/floating-input";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";


export default function SignInScreen() {
  const { signIn, sendMagicLink } = useAuth();
  const { showError, showSuccess } = useToast();
  const router = useRouter();
  const colors = useTheme();
  const styles = makeStyles(colors);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [unconfirmedModalVisible, setUnconfirmedModalVisible] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);

  async function handleSignIn() {
    if (!email || !password) {
      showError("Missing fields", "Please enter your email and password.");
      return;
    }
    try {
      setLoading(true);
      await signIn(email.trim().toLowerCase(), password);
    } catch (err: any) {
      const errMsg = (err?.message || "").toLowerCase();
      if (
        errMsg.includes("email not confirmed") ||
        errMsg.includes("confirm your email") ||
        errMsg.includes("unconfirmed") ||
        (err?.status === 400 && errMsg.includes("email"))
      ) {
        setUnconfirmedModalVisible(true);
      } else {
        showError("Sign in failed", err.message ?? "Unknown error");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleResendConfirmation() {
    if (!email.trim()) return;
    try {
      setResendingEmail(true);
      await sendMagicLink(email.trim().toLowerCase());
      showSuccess(
        "Verification Sent",
        "A new confirmation link was sent to your email.",
      );
      setUnconfirmedModalVisible(false);
    } catch (err: any) {
      showError(
        "Resend Failed",
        err.message ?? "Could not resend confirmation email.",
      );
    } finally {
      setResendingEmail(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <View style={styles.headerContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace("/");
                }
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>Sign in to your{"\n"}Account</Text>
            <Text style={styles.headerSubtitle}>
              Please enter your credentials to continue.
            </Text>
          </View>

          <View style={styles.formContainer}>
            <FloatingInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              themeColors={colors}
            />

            <FloatingInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              isPassword
              themeColors={colors}
            />

            <TouchableOpacity
              style={styles.forgotPassContainer}
              onPress={() => router.push("/auth/forgot-password")}
              activeOpacity={0.7}
            >
              <Text style={styles.forgotPassText}>Forgot Password?</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleSignIn}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Login</Text>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>Or login with</Text>
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.socialRow}>
              <TouchableOpacity style={styles.socialButton} activeOpacity={0.8}>
                <Ionicons name="logo-apple" size={22} color={colors.text} />
                <Text style={styles.socialText}>Apple</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.socialButton} activeOpacity={0.8}>
                <Ionicons name="logo-google" size={20} color="#EA4335" />
                <Text style={styles.socialText}>Google</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Don't have account? </Text>
              <TouchableOpacity onPress={() => router.replace("/auth/sign-up")}>
                <Text style={styles.footerLink}>Register</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </ScrollView>

      {/* Unconfirmed Email Alert Modal */}
      <Modal
        visible={unconfirmedModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setUnconfirmedModalVisible(false)}
      >
        <TouchableWithoutFeedback
          onPress={() => setUnconfirmedModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalCard}>
                <View style={styles.modalIconContainer}>
                  <Ionicons
                    name="mail-unread-outline"
                    size={36}
                    color="#F59E0B"
                  />
                </View>

                <Text style={styles.modalTitle}>Email Not Confirmed</Text>

                <Text style={styles.modalMessage}>
                  You need to verify your email address (
                  <Text style={{ fontWeight: "700", color: colors.text }}>
                    {email}
                  </Text>
                  ) before logging in. Please check your inbox or spam folder
                  for the confirmation link.
                </Text>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.resendBtn}
                    onPress={handleResendConfirmation}
                    disabled={resendingEmail}
                    activeOpacity={0.85}
                  >
                    {resendingEmail ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <Text style={styles.resendBtnText}>
                        Resend Email Link
                      </Text>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.modalPrimaryBtn}
                    onPress={() => setUnconfirmedModalVisible(false)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.modalPrimaryBtnText}>
                      OK, I'll Check
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      flexGrow: 1,
    },
    headerContainer: {
      backgroundColor: colors.headerBackground,
      borderBottomLeftRadius: 31,
      borderBottomRightRadius: 31,
      paddingTop: Platform.OS === "ios" ? 60 : 44,
      paddingBottom: 36,
      paddingHorizontal: 24,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "rgba(15, 23, 42, 0.06)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 24,
    },
    headerTitle: {
      fontSize: 30,
      fontWeight: "800",
      color: colors.text,
      lineHeight: 38,
      textAlign: "center",
    },
    headerSubtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      marginTop: 10,
    },
    formContainer: {
      paddingHorizontal: 24,
      paddingTop: 32,
      paddingBottom: 24,
    },
    forgotPassContainer: {
      alignSelf: "flex-end",
      marginTop: 4,
      marginBottom: 24,
    },
    forgotPassText: {
      color: colors.primaryLight,
      fontSize: 13,
      fontWeight: "600",
    },
    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      height: 56,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.45,
      shadowRadius: 16,
      elevation: 10,
    },
    primaryButtonText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "700",
    },
    dividerRow: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 28,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.borderLight,
    },
    dividerText: {
      color: colors.textSecondary,
      fontSize: 13,
      paddingHorizontal: 12,
    },
    socialRow: {
      flexDirection: "row",
      gap: 14,
    },
    socialButton: {
      flex: 1,
      flexDirection: "row",
      height: 54,
      borderRadius: 10,
      borderWidth: 1.2,
      borderColor: colors.border,
      backgroundColor: colors.cardBackground,
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    socialText: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "600",
    },
    footerRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginTop: 32,
    },
    footerText: {
      color: colors.textSecondary,
      fontSize: 14,
    },
    footerLink: {
      color: colors.primaryLight,
      fontSize: 14,
      fontWeight: "700",
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
      zIndex: 99999,
    },
    modalCard: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: colors.cardBackground,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 24,
      alignItems: "center",
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.25,
      shadowRadius: 20,
      elevation: 10,
      zIndex: 100000,
    },
    modalIconContainer: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: "rgba(245, 158, 11, 0.12)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
      marginBottom: 10,
    },
    modalMessage: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: "center",
      lineHeight: 22,
      marginBottom: 24,
    },
    modalActions: {
      width: "100%",
      gap: 10,
    },
    resendBtn: {
      backgroundColor: colors.headerBackground,
      borderRadius: 10,
      height: 48,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
    },
    resendBtnText: {
      color: colors.primary,
      fontSize: 14,
      fontWeight: "700",
    },
    modalPrimaryBtn: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      height: 48,
      justifyContent: "center",
      alignItems: "center",
    },
    modalPrimaryBtnText: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "700",
    },
  });
}

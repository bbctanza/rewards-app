import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { FloatingInput } from '@/components/ui/floating-input';
import { useTheme } from '@/hooks/use-theme';

export default function ForgotPasswordScreen() {
  const { resetPasswordForEmail, sendMagicLink } = useAuth();
  const { showSuccess, showError } = useToast();
  const router = useRouter();
  const colors = useTheme();
  const styles = makeStyles(colors);

  const [email, setEmail] = useState('');
  const [loadingReset, setLoadingReset] = useState(false);
  const [loadingMagic, setLoadingMagic] = useState(false);

  async function handleSendReset() {
    if (!email.trim()) {
      showError('Missing Email', 'Please enter your account email address.');
      return;
    }
    try {
      setLoadingReset(true);
      await resetPasswordForEmail(email.trim().toLowerCase());
      showSuccess('Email Sent', 'Check your inbox for the password reset link.');
    } catch (err: any) {
      showError('Error', err.message ?? 'Could not send reset email');
    } finally {
      setLoadingReset(false);
    }
  }

  async function handleSendMagicLink() {
    if (!email.trim()) {
      showError('Missing Email', 'Please enter your account email address.');
      return;
    }
    try {
      setLoadingMagic(true);
      await sendMagicLink(email.trim().toLowerCase());
      showSuccess('Magic Link Sent', 'Check your inbox to sign in instantly.');
    } catch (err: any) {
      showError('Error', err.message ?? 'Could not send magic link');
    } finally {
      setLoadingMagic(false);
    }
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}>
          <View style={styles.headerContainer}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>Account Recovery</Text>
            <Text style={styles.headerSubtitle}>
              Enter your email to receive a password reset link or dynamic OTP Magic Link.
            </Text>
          </View>

          <View style={styles.formContainer}>
            <FloatingInput
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              themeColors={colors}
            />

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleSendReset}
              disabled={loadingReset || loadingMagic}
              activeOpacity={0.85}>
              {loadingReset ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Send Reset Link</Text>
              )}
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>Or sign in instantly</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={handleSendMagicLink}
              disabled={loadingReset || loadingMagic}
              activeOpacity={0.85}>
              {loadingMagic ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.secondaryButtonText}>Send Magic Link / OTP</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </ScrollView>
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
      paddingTop: Platform.OS === 'ios' ? 60 : 44,
      paddingBottom: 36,
      paddingHorizontal: 24,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: 'rgba(15, 23, 42, 0.06)',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 24,
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: '800',
      color: colors.text,
      textAlign: 'center',
    },
    headerSubtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: 10,
      lineHeight: 20,
    },
    formContainer: {
      paddingHorizontal: 24,
      paddingTop: 32,
      paddingBottom: 24,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 23,
      height: 54,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 16,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.3,
      shadowRadius: 12,
      elevation: 6,
    },
    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },
    secondaryButton: {
      backgroundColor: colors.cardBackground,
      borderRadius: 23,
      height: 54,
      borderWidth: 1.5,
      borderColor: colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
    secondaryButtonText: {
      color: colors.primary,
      fontSize: 16,
      fontWeight: '700',
    },
    dividerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginVertical: 24,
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
  });
}

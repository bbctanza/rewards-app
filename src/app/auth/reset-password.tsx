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
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { FloatingInput } from '@/components/ui/floating-input';
import { useTheme } from '@/hooks/use-theme';

export default function ResetPasswordScreen() {
  const { updatePassword } = useAuth();
  const { showSuccess, showError } = useToast();
  const router = useRouter();
  const colors = useTheme();
  const styles = makeStyles(colors);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleUpdatePassword() {
    if (!newPassword || !confirmPassword) {
      showError('Missing Fields', 'Please complete both password fields.');
      return;
    }
    if (newPassword.length < 6) {
      showError('Password Too Short', 'Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showError('Mismatch', 'Passwords do not match.');
      return;
    }
    try {
      setLoading(true);
      await updatePassword(newPassword);
      showSuccess('Success', 'Your password has been updated!');
      router.replace('/');
    } catch (err: any) {
      showError('Update Failed', err.message ?? 'Could not update password');
    } finally {
      setLoading(false);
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
            <Text style={styles.headerTitle}>Reset Password</Text>
            <Text style={styles.headerSubtitle}>
              Please enter your new password below.
            </Text>
          </View>

          <View style={styles.formContainer}>
            <FloatingInput
              label="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              isPassword
              showPasswordStrength
              themeColors={colors}
            />

            <FloatingInput
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              isPassword
              themeColors={colors}
            />

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleUpdatePassword}
              disabled={loading}
              activeOpacity={0.85}>
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Update Password</Text>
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
    },
    formContainer: {
      paddingHorizontal: 24,
      paddingTop: 32,
      paddingBottom: 24,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 10,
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
  });
}

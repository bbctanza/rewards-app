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
import { Alert } from '@/utils/alert';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { FloatingInput } from '@/components/ui/floating-input';
import { useTheme } from '@/hooks/use-theme';

import { Colors } from '@/constants/theme';

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const { showError, showSuccess } = useToast();
  const router = useRouter();
  const colors = useTheme();
  const styles = makeStyles(colors);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    if (!displayName || !email || !password || !repeatPassword) {
      showError('Missing fields', 'Please fill in all fields.');
      return;
    }
    if (password !== repeatPassword) {
      showError('Password mismatch', 'Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      showError('Weak password', 'Password must be at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      await signUp(email.trim().toLowerCase(), password, displayName.trim());
      showSuccess('Account created! 🎉', 'Your account was registered. Please sign in.');
      router.push('/auth/sign-in');
    } catch (err: any) {
      const message =
        typeof err?.message === 'string' && !err.message.startsWith('{')
          ? err.message
          : 'Something went wrong. Please try again.';
      showError('Sign up failed', message);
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
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/');
                }
              }}
              activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>Create your{'\n'}Account</Text>
            <Text style={styles.headerSubtitle}>
              Please fill in the details to get started.
            </Text>
          </View>

          <View style={styles.formContainer}>
            <FloatingInput
              label="Full Name"
              value={displayName}
              onChangeText={setDisplayName}
              autoCapitalize="words"
              themeColors={colors}
            />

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

            <FloatingInput
              label="Repeat Password"
              value={repeatPassword}
              onChangeText={setRepeatPassword}
              isPassword
              themeColors={colors}
            />

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleSignUp}
              disabled={loading}
              activeOpacity={0.85}>
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Register</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>Already have an account? </Text>
              <TouchableOpacity onPress={() => router.push('/auth/sign-in')}>
                <Text style={styles.footerLink}>Log in</Text>
              </TouchableOpacity>
            </View>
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
      borderBottomLeftRadius: 36,
      borderBottomRightRadius: 36,
      paddingTop: Platform.OS === 'ios' ? 60 : 44,
      paddingBottom: 36,
      paddingHorizontal: 24,
    },
    backButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: 'rgba(15, 23, 42, 0.06)',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 24,
    },
    headerTitle: {
      fontSize: 28,
      fontWeight: '800',
      color: colors.text,
      lineHeight: 36,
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
      paddingTop: 24,
      paddingBottom: 32,
    },
    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 28,
      height: 56,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 20,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.45,
      shadowRadius: 16,
      elevation: 10,
    },
    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },
    footerRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 28,
    },
    footerText: {
      color: colors.textSecondary,
      fontSize: 14,
    },
    footerLink: {
      color: colors.primaryLight,
      fontSize: 14,
      fontWeight: '700',
    },
  });
}

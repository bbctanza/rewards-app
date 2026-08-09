import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/hooks/use-theme';
import * as Linking from 'expo-linking';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const searchParams = useLocalSearchParams();
  const { showSuccess, showError } = useToast();
  const colors = useTheme();
  const [statusMsg, setStatusMsg] = useState('Verifying authentication...');

  useEffect(() => {
    let active = true;

    async function handleAuthRedirect() {
      try {
        // Parse incoming URL from Expo Linking or window location
        const initialUrl = await Linking.getInitialURL();
        const currentUrl = typeof window !== 'undefined' ? window.location.href : initialUrl;

        if (currentUrl) {
          // Check for error parameters in query or fragment
          if (currentUrl.includes('error=')) {
            const urlObj = new URL(currentUrl.replace('#', '?'));
            const errorDescription = urlObj.searchParams.get('error_description') || 'Authentication link invalid or expired.';
            if (active) {
              showError('Auth Link Error', errorDescription);
              router.replace('/auth/sign-in');
            }
            return;
          }

          // Handle Recovery type specifically
          if (currentUrl.includes('type=recovery') || searchParams.type === 'recovery') {
            if (active) {
              setStatusMsg('Redirecting to Password Reset...');
              showSuccess('Verified', 'Please create a new password.');
              router.replace('/auth/reset-password');
            }
            return;
          }
        }

        // Fetch current session to verify login state
        const { data: { session }, error } = await supabase.auth.getSession();

        if (error) {
          throw error;
        }

        if (session && active) {
          showSuccess('Authenticated', 'Welcome back!');
          router.replace('/');
        } else if (active) {
          // If no session established yet, delay briefly for onAuthStateChange to process URL
          setTimeout(async () => {
            const { data: { session: retrySession } } = await supabase.auth.getSession();
            if (retrySession) {
              showSuccess('Authenticated', 'Welcome back!');
              router.replace('/');
            } else {
              showError('Auth Error', 'Could not verify link. Please sign in again.');
              router.replace('/auth/sign-in');
            }
          }, 1500);
        }
      } catch (err: any) {
        if (active) {
          showError('Verification Failed', err.message || 'An error occurred during authentication.');
          router.replace('/auth/sign-in');
        }
      }
    }

    handleAuthRedirect();

    return () => {
      active = false;
    };
  }, [searchParams, router, showError, showSuccess]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.text, { color: colors.text }]}>{statusMsg}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  text: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});

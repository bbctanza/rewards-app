import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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

  const [deepLinkUrl, setDeepLinkUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function handleAuthRedirect() {
      try {
        const initialUrl = await Linking.getInitialURL();
        const currentUrl = typeof window !== 'undefined' ? window.location.href : initialUrl;

        // On Web, calculate the native custom scheme link (rewardsappyah://...)
        if (typeof window !== 'undefined' && currentUrl && !currentUrl.startsWith('rewardsappyah://')) {
          const appSchemeUrl = currentUrl.replace(/^https?:\/\/[^\/]+/, 'rewardsappyah://');
          setDeepLinkUrl(appSchemeUrl);

          // Trigger automatic browser navigation to custom app scheme
          try {
            window.location.href = appSchemeUrl;
          } catch (e) {
            console.log('[AuthCallback] window.location app trigger skipped:', e);
          }
        }

        if (currentUrl) {
          // 1. Check for error parameters in query or fragment
          if (currentUrl.includes('error=')) {
            const urlObj = new URL(currentUrl.replace('#', '?'));
            const errorDescription =
              urlObj.searchParams.get('error_description') ||
              'Authentication link invalid or expired.';
            if (active) {
              showError('Auth Link Error', errorDescription);
              router.replace('/auth/sign-in');
            }
            return;
          }

          // 2. Handle PKCE code flow (e.g. ?code=...)
          const urlObj = new URL(currentUrl.replace('#', '?'));
          const code = urlObj.searchParams.get('code');
          if (code) {
            setStatusMsg('Exchanging authorization code...');
            const { data, error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
            if (exchangeErr) {
              console.error('[AuthCallback] exchangeCodeForSession error:', exchangeErr);
            } else if (data.session && active) {
              if (currentUrl.includes('type=recovery') || searchParams.type === 'recovery') {
                showSuccess('Email Confirmed', 'Please reset your password.');
                router.replace('/auth/reset-password');
              } else {
                showSuccess('Email Confirmed! 🎉', 'Your account is now verified.');
                router.replace('/');
              }
              return;
            }
          }

          // 3. Handle Hash Fragment parameters (e.g. #access_token=...&refresh_token=...)
          const hashIndex = currentUrl.indexOf('#');
          if (hashIndex !== -1) {
            const hashString = currentUrl.substring(hashIndex + 1);
            const hashParams = new URLSearchParams(hashString);
            const accessToken = hashParams.get('access_token');
            const refreshToken = hashParams.get('refresh_token');

            if (accessToken && refreshToken) {
              setStatusMsg('Setting user session...');
              const { data, error: setSessionErr } = await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              });

              if (!setSessionErr && data.session && active) {
                if (hashParams.get('type') === 'recovery' || searchParams.type === 'recovery') {
                  showSuccess('Email Confirmed', 'Please reset your password.');
                  router.replace('/auth/reset-password');
                } else {
                  showSuccess('Email Confirmed! 🎉', 'Your account is now verified.');
                  router.replace('/');
                }
                return;
              }
            }
          }

          // 4. Handle Recovery type specifically if session is already active
          if (currentUrl.includes('type=recovery') || searchParams.type === 'recovery') {
            if (active) {
              setStatusMsg('Redirecting to Password Reset...');
              showSuccess('Verified', 'Please create a new password.');
              router.replace('/auth/reset-password');
            }
            return;
          }
        }

        // 5. Fallback: Fetch current session to verify login state
        const { data: { session }, error } = await supabase.auth.getSession();

        if (error) {
          throw error;
        }

        if (session && active) {
          showSuccess('Email Verified! 🎉', 'Welcome!');
          router.replace('/');
        } else if (active) {
          setTimeout(async () => {
            const { data: { session: retrySession } } = await supabase.auth.getSession();
            if (retrySession) {
              showSuccess('Email Verified! 🎉', 'Welcome!');
              router.replace('/');
            } else {
              showError('Auth Error', 'Could not verify link. Please sign in again.');
              router.replace('/auth/sign-in');
            }
          }, 2000);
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

  async function openInApp() {
    if (!deepLinkUrl) return;
    try {
      if (typeof window !== 'undefined') {
        window.location.href = deepLinkUrl;
      } else {
        await Linking.openURL(deepLinkUrl);
      }
    } catch (err) {
      showError('App Not Installed', 'Opening web version instead.');
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={[styles.text, { color: colors.text }]}>{statusMsg}</Text>

      {deepLinkUrl && (
        <TouchableOpacity
          style={[styles.appButton, { backgroundColor: colors.primary }]}
          onPress={openInApp}
          activeOpacity={0.85}>
          <Ionicons name="open-outline" size={20} color="#FFFFFF" />
          <Text style={styles.appButtonText}>Open in Mobile App</Text>
        </TouchableOpacity>
      )}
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
  appButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 28,
    paddingHorizontal: 24,
    height: 48,
    borderRadius: 10,
  },
  appButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});

import { useEffect, useRef, useState } from 'react';
import { useLinkingURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Platform } from 'react-native';
import { BeaconAuthLayout } from '@/components/beacon/beacon-auth-layout';
import { BeaconButton, BeaconLink, useBeaconColors } from '@/components/beacon/beacon-controls';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';

async function verifyLink(link: string | null) {
  if (!link) throw new Error('Missing authentication link.');

  const url = new URL(link);
  if (!`/${url.hostname}${url.pathname}`.endsWith('/auth/callback')) {
    throw new Error('Missing authentication link.');
  }

  const fragment = new URLSearchParams(url.hash.slice(1));
  if (url.searchParams.has('error') || fragment.has('error') ||
      url.searchParams.has('error_code') || fragment.has('error_code')) {
    throw new Error('Authentication link expired or invalid.');
  }

  const code = url.searchParams.get('code');
  const accessToken = fragment.get('access_token');
  const refreshToken = fragment.get('refresh_token');
  const recovery = fragment.get('type') === 'recovery' || url.searchParams.get('type') === 'recovery';

  if (!code && !(accessToken && refreshToken)) throw new Error('Missing authentication credentials.');

  const result = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.setSession({ access_token: accessToken!, refresh_token: refreshToken! });
  if (result.error || !result.data.session) throw new Error('Authentication link expired or invalid.');

  return { recovery, userId: result.data.session.user.id };
}

export default function AuthCallbackScreen() {
  const nativeUrl = useLinkingURL();
  const url = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : nativeUrl;
  const router = useRouter();
  const colors = useBeaconColors();
  const { setRecoveryUserId } = useAuth();
  const [failedUrl, setFailedUrl] = useState<typeof url | undefined>();
  const request = useRef<{ url: typeof url; result: ReturnType<typeof verifyLink> } | null>(null);

  useEffect(() => {
    if (request.current?.url !== url) request.current = { url, result: verifyLink(url) };
    let active = true;

    request.current.result.then(({ recovery, userId }) => {
      if (!active) return;
      setRecoveryUserId(recovery ? userId : null);
      router.replace(recovery ? '/auth/reset-password' : '/');
    }).catch(() => {
      if (active) setFailedUrl(url);
    });

    return () => { active = false; };
  }, [url, router, setRecoveryUserId]);

  if (failedUrl === url) {
    return (
      <BeaconAuthLayout title="Link unavailable" description="This link may have expired. Request a new link or return to sign in.">
        <BeaconButton label="Request a password reset link" onPress={() => router.replace('/auth/forgot-password')} />
        <BeaconLink label="Back to sign in" onPress={() => router.replace('/auth/sign-in')} />
      </BeaconAuthLayout>
    );
  }

  return (
    <BeaconAuthLayout title="Verifying your link">
      <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Verifying your link" />
    </BeaconAuthLayout>
  );
}

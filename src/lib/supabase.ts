import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import type { Database } from '@/types/database';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_KEY!;

const isServer = Platform.OS === 'web' && typeof window === 'undefined';

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: isServer ? undefined : AsyncStorage,
    autoRefreshToken: !isServer,
    persistSession: !isServer,
    // The callback route consumes both web and native links before routing by role.
    detectSessionInUrl: false,
  },
});

/**
 * Returns the appropriate redirect URL for email auth callbacks across web and mobile.
 */
export function getAuthRedirectUrl(recovery = false) {
  const queryParams = recovery ? { type: 'recovery' } : undefined;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const url = new URL('/auth/callback', window.location.origin);
    if (queryParams) url.searchParams.set('type', queryParams.type);
    return url.toString();
  }
  return Linking.createURL('auth/callback', { queryParams });
}


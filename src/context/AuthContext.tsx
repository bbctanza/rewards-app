import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, getAuthRedirectUrl } from '@/lib/supabase';
import type { Database, UserRole } from '@/types/database';

type Profile = Database['public']['Tables']['profiles']['Row'];

interface AuthContextValue {
  /** Raw Supabase session — null when signed out */
  session: Session | null;
  /** Supabase Auth user object */
  user: User | null;
  /** Full profile row from the `profiles` table */
  profile: Profile | null;
  /** Shortcut to the user's role — null while loading */
  role: UserRole | null;
  /** True while the initial session / profile is being resolved */
  loading: boolean;
  /** Sign in with email + password */
  signIn: (email: string, password: string) => Promise<void>;
  /** Sign up with email, password, and display name */
  signUp: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<void>;
  /** Sign the current user out */
  signOut: () => Promise<void>;
  /** Force-refresh the profile from the database */
  refreshProfile: () => Promise<void>;
  /** Send password reset email */
  resetPasswordForEmail: (email: string) => Promise<void>;
  /** Update user password (when authenticated or in recovery flow) */
  updatePassword: (newPassword: string) => Promise<void>;
  /** Send magic link or OTP email */
  sendMagicLink: (email: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  recoveryUserId: string | null;
  setRecoveryUserId: (userId: string | null) => void;
  /** Request update user email */
  updateEmail: (newEmail: string) => Promise<void>;
  /** Reauthenticate user before sensitive operations */
  reauthenticate: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryUserId, setRecoveryUserId] = useState<string | null>(null);

  // Fetch profile from Supabase and update local state
  const fetchProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('[AuthContext] fetchProfile error:', error.message);
      setProfile(null);
    } else {
      setProfile(data);
    }
  }, []);

  // Expose as refreshProfile so other screens can call it after mutations
  const refreshProfile = useCallback(async () => {
    if (session?.user?.id) {
      await fetchProfile(session.user.id);
    }
  }, [session, fetchProfile]);

  // Bootstrap: get the existing session on mount and subscribe to changes
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (!mounted) return;
      setSession(s);
      if (s?.user) {
        fetchProfile(s.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, s) => {
        if (!mounted) return;
        setSession(s);
        if (s?.user) {
          fetchProfile(s.user.id);
        } else {
          setProfile(null);
          setRecoveryUserId(null);
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string) => {
      const redirectTo = getAuthRedirectUrl();
      const res = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName },
          emailRedirectTo: redirectTo,
        },
      });
      if (res.error) {
        throw new Error(res.error.message || 'Sign up failed');
      }

      // Supabase Auth returns a user object with an empty `identities` array when sign up is attempted for an existing email
      if (res.data?.user && Array.isArray(res.data.user.identities) && res.data.user.identities.length === 0) {
        throw new Error('An account with this email already exists. Please log in instead.');
      }
    },
    []
  );

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setProfile(null);
  }, []);

  const resetPasswordForEmail = useCallback(async (email: string) => {
    const redirectTo = getAuthRedirectUrl(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }, []);

  const sendMagicLink = useCallback(async (email: string) => {
    const redirectTo = getAuthRedirectUrl();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: redirectTo,
        shouldCreateUser: false,
      },
    });
    if (error) throw error;
  }, []);

  const resendVerification = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: getAuthRedirectUrl() },
    });
    if (error) throw error;
  }, []);

  const updateEmail = useCallback(async (newEmail: string) => {
    const redirectTo = getAuthRedirectUrl();
    const { error } = await supabase.auth.updateUser(
      { email: newEmail },
      { emailRedirectTo: redirectTo }
    );
    if (error) throw error;
  }, []);

  const reauthenticate = useCallback(async (password: string) => {
    if (!session?.user?.email) throw new Error('User is not signed in.');
    const { error } = await supabase.auth.reauthenticate();
    if (error) {
      // Fallback to signInWithPassword verification if reauthenticate standard endpoint isn't enabled
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: session.user.email,
        password,
      });
      if (signInErr) throw signInErr;
    }
  }, [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      role: profile?.role ?? null,
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      resetPasswordForEmail,
      updatePassword,
      sendMagicLink,
      resendVerification,
      recoveryUserId,
      setRecoveryUserId,
      updateEmail,
      reauthenticate,
    }),
    [
      session,
      profile,
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
      resetPasswordForEmail,
      updatePassword,
      sendMagicLink,
      resendVerification,
      recoveryUserId,
      updateEmail,
      reauthenticate,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Hook — throws if used outside <AuthProvider> */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}


import { useState } from 'react';
import { useRouter } from 'expo-router';
import { BeaconAuthLayout } from '@/components/beacon/beacon-auth-layout';
import { BeaconButton, BeaconField, BeaconLink } from '@/components/beacon/beacon-controls';
import { VerifyEmail } from '@/components/beacon/verify-email';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const { showError } = useToast();
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');

  async function handleSignUp() {
    if (loading) return;
    const name = displayName.trim();
    const address = email.trim().toLowerCase();
    if (!name || !address || !password || !confirmation) {
      showError('Missing fields', 'Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      showError('Weak password', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmation) {
      showError('Password mismatch', 'Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await signUp(address, password, name);
      setVerificationEmail(address);
    } catch (error) {
      showError('Sign up failed', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (verificationEmail) {
    return <VerifyEmail email={verificationEmail} onBack={() => router.replace('/auth/sign-in')} />;
  }

  return (
    <BeaconAuthLayout
      title="Create account"
      headline={'Serve with\njoy.'}
      onBack={() => router.canGoBack() ? router.back() : router.replace('/')}
      footer={<BeaconLink label="Already have an account? Sign in" onPress={() => router.replace('/auth/sign-in')} />}
    >
      <BeaconField label="Full name" placeholder="Your name" value={displayName} onChangeText={setDisplayName} autoComplete="name" />
      <BeaconField
        label="Email address" placeholder="you@example.com" value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email"
      />
      <BeaconField
        label="Password" placeholder="Create your password" value={password} onChangeText={setPassword}
        password autoCapitalize="none" autoComplete="new-password"
      />
      <BeaconField
        label="Confirm password" placeholder="Re-enter your password" value={confirmation} onChangeText={setConfirmation}
        password autoCapitalize="none" autoComplete="new-password" onSubmitEditing={handleSignUp}
      />
      <BeaconButton label="Create account" onPress={handleSignUp} busy={loading} />
    </BeaconAuthLayout>
  );
}

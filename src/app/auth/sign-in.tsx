import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { BeaconAuthLayout } from '@/components/beacon/beacon-auth-layout';
import { BeaconButton, BeaconField, BeaconLink } from '@/components/beacon/beacon-controls';
import { VerifyEmail } from '@/components/beacon/verify-email';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const { showError } = useToast();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');

  async function handleSignIn() {
    if (loading) return;
    const address = email.trim().toLowerCase();
    if (!address || !password) {
      showError('Missing fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await signIn(address, password);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      if ((error as { code?: string })?.code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
        setVerificationEmail(address);
      } else {
        showError('Sign in failed', message);
      }
    } finally {
      setLoading(false);
    }
  }

  if (verificationEmail) {
    return <VerifyEmail email={verificationEmail} onBack={() => setVerificationEmail('')} />;
  }

  return (
    <BeaconAuthLayout
      title="Welcome back"
      headline={'Grow in\nfaith.'}
      onBack={() => router.canGoBack() ? router.back() : router.replace('/')}
      footer={<BeaconLink label="New to Beacon? Create an account" onPress={() => router.replace('/auth/sign-up')} />}
    >
      <BeaconField
        label="Email address" placeholder="you@example.com" value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email"
      />
      <BeaconField
        label="Password" placeholder="Enter your password" value={password} onChangeText={setPassword}
        password autoCapitalize="none" autoComplete="current-password" onSubmitEditing={handleSignIn}
      />
      <View style={{ alignSelf: 'flex-end' }}>
        <BeaconLink label="Forgot password?" onPress={() => router.push('/auth/forgot-password')} />
      </View>
      <BeaconButton label="Sign in" onPress={handleSignIn} busy={loading} />
    </BeaconAuthLayout>
  );
}

import { useState } from 'react';
import { useRouter } from 'expo-router';
import { BeaconAuthLayout } from '@/components/beacon/beacon-auth-layout';
import { BeaconButton, BeaconField, BeaconLink } from '@/components/beacon/beacon-controls';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export default function ForgotPasswordScreen() {
  const { resetPasswordForEmail, sendMagicLink } = useAuth();
  const { showError, showSuccess } = useToast();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [pending, setPending] = useState<'reset' | 'magic' | null>(null);

  async function sendEmail(kind: 'reset' | 'magic') {
    if (pending) return;
    const address = sentTo || email.trim().toLowerCase();
    if (!address) {
      showError('Missing email', 'Enter your account email address.');
      return;
    }

    setPending(kind);
    try {
      if (kind === 'reset') {
        await resetPasswordForEmail(address);
        if (sentTo) showSuccess('Reset link requested', 'Check your inbox for the latest email.');
        setSentTo(address);
      } else {
        await sendMagicLink(address);
        showSuccess('Sign-in link requested', 'Check your inbox for the link.');
      }
    } catch (error) {
      showError('Could not send email', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setPending(null);
    }
  }

  const signIn = () => router.replace('/auth/sign-in');

  if (sentTo) {
    return (
      <BeaconAuthLayout
        title="Check your email"
        description={`If an account exists for ${sentTo}, you’ll receive a password reset link.`}
        onBack={() => setSentTo('')}
        footer={<BeaconLink label="Use a different email" onPress={() => { setEmail(''); setSentTo(''); }} />}
      >
        <BeaconButton label="Back to sign in" onPress={signIn} />
        <BeaconButton label="Resend reset link" variant="outline" onPress={() => sendEmail('reset')} busy={pending === 'reset'} />
      </BeaconAuthLayout>
    );
  }

  return (
    <BeaconAuthLayout
      title="Forgot password?"
      description="Enter your email address to request a password reset link."
      onBack={() => router.canGoBack() ? router.back() : signIn()}
      footer={<BeaconLink label="Back to sign in" onPress={signIn} />}
    >
      <BeaconField
        label="Email address" placeholder="you@example.com" value={email} onChangeText={setEmail}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email"
        onSubmitEditing={() => sendEmail('reset')}
      />
      <BeaconButton label="Send reset link" onPress={() => sendEmail('reset')} busy={pending === 'reset'} disabled={pending === 'magic'} />
      <BeaconButton label="Email me a sign-in link" variant="outline" onPress={() => sendEmail('magic')} busy={pending === 'magic'} disabled={pending === 'reset'} />
    </BeaconAuthLayout>
  );
}

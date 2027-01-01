import { useState } from 'react';
import { useRouter } from 'expo-router';
import { BeaconAuthLayout } from '@/components/beacon/beacon-auth-layout';
import { BeaconButton, BeaconField } from '@/components/beacon/beacon-controls';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export default function ResetPasswordScreen() {
  const { session, recoveryUserId, setRecoveryUserId, updatePassword } = useAuth();
  const { showError } = useToast();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [updated, setUpdated] = useState(false);
  const canReset = !!recoveryUserId && session?.user.id === recoveryUserId;

  async function resetPassword() {
    if (!canReset || busy) return;
    if (password.length < 6) {
      showError('Weak password', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmation) {
      showError('Password mismatch', 'Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await updatePassword(password);
      setUpdated(true);
      setRecoveryUserId(null);
      setPassword('');
      setConfirmation('');
    } catch (error) {
      showError('Could not update password', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (updated) {
    return (
      <BeaconAuthLayout title="Password updated" description="Your new password is ready to use.">
        <BeaconButton label={session ? 'Continue to Beacon' : 'Sign in'} onPress={() => router.replace(session ? '/' : '/auth/sign-in')} />
      </BeaconAuthLayout>
    );
  }

  if (!canReset) {
    return (
      <BeaconAuthLayout title="Reset link required" description="Open the link from your password reset email to continue.">
        <BeaconButton label="Request a new reset link" onPress={() => router.replace('/auth/forgot-password')} />
      </BeaconAuthLayout>
    );
  }

  return (
    <BeaconAuthLayout title="Set a new password" description="Choose a new password for your Beacon account.">
      <BeaconField
        label="New password" placeholder="Enter your new password" value={password} onChangeText={setPassword}
        password autoCapitalize="none" autoComplete="new-password"
      />
      <BeaconField
        label="Confirm password" placeholder="Re-enter your password" value={confirmation} onChangeText={setConfirmation}
        password autoCapitalize="none" autoComplete="new-password" onSubmitEditing={resetPassword}
      />
      <BeaconButton label="Reset password" onPress={resetPassword} busy={busy} />
    </BeaconAuthLayout>
  );
}

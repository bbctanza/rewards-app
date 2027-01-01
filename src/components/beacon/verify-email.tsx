import { useState } from 'react';
import { BeaconAuthLayout } from '@/components/beacon/beacon-auth-layout';
import { BeaconButton, BeaconLink } from '@/components/beacon/beacon-controls';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

export function VerifyEmail({ email, onBack }: { email: string; onBack: () => void }) {
  const { resendVerification } = useAuth();
  const { showError, showSuccess } = useToast();
  const [resending, setResending] = useState(false);

  async function resend() {
    if (resending) return;
    setResending(true);
    try {
      await resendVerification(email);
      showSuccess('Verification requested', 'Check your inbox for the verification email.');
    } catch (error) {
      showError('Could not resend email', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setResending(false);
    }
  }

  return (
    <BeaconAuthLayout
      title="Verify your email"
      description={`Open the verification link sent to ${email}.`}
      onBack={onBack}
      footer={<BeaconLink label="Back to sign in" onPress={onBack} />}
    >
      <BeaconButton label="I’ve verified my email" onPress={onBack} />
      <BeaconButton label="Resend verification email" onPress={resend} variant="outline" busy={resending} />
    </BeaconAuthLayout>
  );

}

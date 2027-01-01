import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { BeaconButton, BeaconField, BeaconLink } from '@/components/beacon/beacon-controls';
import { MemberPage, memberPageStyles } from '@/components/beacon/member-page';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { supabase } from '@/lib/supabase';

export default function MemberChangePasswordScreen() {
  const router = useRouter();
  const { user, resetPasswordForEmail } = useAuth();
  const { showSuccess, showError } = useToast();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState<'save' | 'reset' | null>(null);
  const back = () => router.canGoBack() ? router.back() : router.replace('/student/profile/security');

  async function change() {
    if (busy || !current || !password || !confirm) return;
    if (password.length < 6) return showError('Password too short', 'Enter at least 6 characters.');
    if (password !== confirm) return showError('Passwords do not match', 'Enter the same new password in both fields.');
    setBusy('save');
    try {
      const { error } = await supabase.auth.updateUser({ password, current_password: current });
      if (error) throw error;
      showSuccess('Password changed');
      back();
    } catch (error) {
      showError('Couldn’t change password', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(null);
    }
  }

  async function recover() {
    if (!user?.email || busy) return;
    setBusy('reset');
    try {
      await resetPasswordForEmail(user.email);
      showSuccess('Check your email', 'Look for the password reset link in your inbox.');
    } catch (error) {
      showError('Couldn’t send reset link', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <MemberPage title="Change password" onBack={() => { if (!busy) back(); }} footer={
      <>
        <BeaconButton label="Save password" onPress={change} busy={busy === 'save'} disabled={!current || !password || !confirm || busy === 'reset'} />
        <BeaconButton label="Cancel" variant="soft" onPress={back} disabled={!!busy} />
      </>
    }>
      <View style={memberPageStyles.form}>
        <BeaconField label="Current password" value={current} onChangeText={setCurrent} password autoComplete="current-password" autoCapitalize="none" />
        <BeaconField label="New password" placeholder="Enter new password" value={password} onChangeText={setPassword} password autoComplete="new-password" autoCapitalize="none" />
        <BeaconField label="Confirm new password" placeholder="Re-enter new password" value={confirm} onChangeText={setConfirm} password autoComplete="new-password" autoCapitalize="none" />
        {!!user?.email && <View style={{ alignSelf: 'flex-start' }}><BeaconLink label={busy === 'reset' ? 'Sending reset link…' : 'Forgot your current password?'} onPress={recover} /></View>}
      </View>
    </MemberPage>
  );
}

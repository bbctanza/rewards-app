import React, { useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FloatingInput } from '@/components/ui/floating-input';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { Alert } from '@/utils/alert';

export function ChangePasswordModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const colors = useTheme();
  const { user, resetPasswordForEmail } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setCurrent(''); setNext(''); setConfirm(''); onClose();
  };
  const changePassword = async () => {
    if (!current || !next || !confirm) return Alert.alert('Missing fields', 'Please complete all three password fields.');
    if (next.length < 6) return Alert.alert('Password too short', 'Your new password must contain at least 6 characters.');
    if (next !== confirm) return Alert.alert('Passwords do not match', 'Please confirm your new password.');
    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
      if (error) throw error;
      setCurrent(''); setNext(''); setConfirm(''); onClose();
      Alert.alert('Password changed', 'Your password has been updated.');
    } catch (error: any) {
      Alert.alert('Could not change password', error.message || 'Please try again.');
    } finally { setBusy(false); }
  };
  const recover = async () => {
    if (!user?.email) return Alert.alert('Email unavailable', 'Your account has no email address.');
    setBusy(true);
    try {
      await resetPasswordForEmail(user.email);
      Alert.alert('Check your email', 'If an account exists for that address, a reset link will be sent.');
    } catch (error: any) {
      Alert.alert('Could not send reset link', error.message || 'Please try again.');
    } finally { setBusy(false); }
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.cardBackground }]}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <Text style={[styles.title, { color: colors.text }]}>Change Password</Text>
            <Text style={[styles.description, { color: colors.textMuted }]}>Enter your current password and choose a new one.</Text>
            <FloatingInput label="Current Password" value={current} onChangeText={setCurrent} isPassword themeColors={colors} autoCapitalize="none" />
            <FloatingInput label="New Password" value={next} onChangeText={setNext} isPassword themeColors={colors} autoCapitalize="none" />
            <FloatingInput label="Confirm New Password" value={confirm} onChangeText={setConfirm} isPassword themeColors={colors} autoCapitalize="none" />
            <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={changePassword} disabled={busy} accessibilityRole="button">
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Change Password</Text>}
            </TouchableOpacity>
            <TouchableOpacity onPress={recover} disabled={busy} style={styles.link} accessibilityRole="button"><Text style={{ color: colors.primary, fontWeight: '700' }}>Forgot current password? Send reset email</Text></TouchableOpacity>
            <TouchableOpacity onPress={close} disabled={busy} style={styles.link} accessibilityRole="button"><Text style={{ color: colors.text, fontWeight: '600' }}>Cancel</Text></TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 14, borderTopRightRadius: 14, maxHeight: '90%' },
  content: { padding: 24, gap: 16, paddingBottom: 36 },
  title: { fontSize: 22, fontWeight: '800' },
  description: { fontSize: 14 },
  button: { minHeight: 48, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  link: { alignItems: 'center', paddingVertical: 8 },
});

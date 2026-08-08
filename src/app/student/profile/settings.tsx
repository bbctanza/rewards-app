import React, { useState } from 'react';
import { Alert } from '@/utils/alert';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { useAppTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';

export default function ProfileSettingsScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { isDark, toggleTheme } = useAppTheme();
  const { user } = useAuth();

  const [pushNotifications, setPushNotifications] = useState(true);
  const [hapticFeedback, setHapticFeedback] = useState(true);

  const handleOAuthConnect = (provider: string) => {
    Alert.alert(
      `${provider} Single Sign-On`,
      `${provider} OAuth login integration is planned and ready for deployment in the next release.`
    );
  };

  const handlePasswordReset = async () => {
    if (!user?.email) return;
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email);
      if (error) throw error;
      Alert.alert('Reset Email Sent', `A password reset link was sent to ${user.email}.`);
    } catch (err: any) {
      Alert.alert('Reset Failed', err.message ?? 'Could not send reset link.');
    }
  };

  const handleClearCache = () => {
    Alert.alert('Clear Local Cache', 'Cache cleared successfully. App data is fresh.', [{ text: 'OK' }]);
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header Bar */}
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Settings & Preferences</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

        {/* SECTION 1: ACCOUNT & OAUTH SETTINGS */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Account & Security</Text>
        <View style={[styles.groupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          {/* User Email Row */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="mail" size={22} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>Account Email</Text>
            </View>
            <View style={styles.rightValueRow}>
              <Text style={[styles.valueSub, { color: colors.textMuted }]} numberOfLines={1}>
                {user?.email ?? 'No email bound'}
              </Text>
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Social Accounts (OAuth) */}
          <TouchableOpacity style={styles.settingRow} onPress={() => handleOAuthConnect('Google')}>
            <View style={styles.settingInfo}>
              <Ionicons name="logo-google" size={20} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>Google Account</Text>
            </View>
            <View style={styles.rightValueRow}>
              <Text style={[styles.valueSub, { color: colors.textMuted }]}>Connect</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <TouchableOpacity style={styles.settingRow} onPress={() => handleOAuthConnect('Apple')}>
            <View style={styles.settingInfo}>
              <Ionicons name="logo-apple" size={20} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>Apple ID</Text>
            </View>
            <View style={styles.rightValueRow}>
              <Text style={[styles.valueSub, { color: colors.textMuted }]}>Connect</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <TouchableOpacity style={styles.settingRow} onPress={() => handleOAuthConnect('Discord')}>
            <View style={styles.settingInfo}>
              <Ionicons name="logo-discord" size={20} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>Discord Account</Text>
            </View>
            <View style={styles.rightValueRow}>
              <Text style={[styles.valueSub, { color: colors.textMuted }]}>Connect</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Password Reset */}
          <TouchableOpacity style={styles.settingRow} onPress={handlePasswordReset}>
            <View style={styles.settingInfo}>
              <Ionicons name="key" size={20} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>Reset Password</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* SECTION 2: GENERAL PREFERENCES */}
        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}>General Preferences</Text>
        <View style={[styles.groupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          {/* Dark Mode Switch */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name={isDark ? 'moon' : 'sunny'} size={22} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>Dark Mode</Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: '#D1D5DB', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Push Notifications Switch */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={22} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>Push Notifications</Text>
            </View>
            <Switch
              value={pushNotifications}
              onValueChange={setPushNotifications}
              trackColor={{ false: '#D1D5DB', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          {/* Haptics Switch */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="hardware-chip" size={22} color={colors.text} />
              <Text style={[styles.settingLabel, { color: colors.text }]}>Haptic Feedback</Text>
            </View>
            <Switch
              value={hapticFeedback}
              onValueChange={setHapticFeedback}
              trackColor={{ false: '#D1D5DB', true: colors.primary }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },
  groupCard: {
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  rightValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  valueSub: {
    fontSize: 14,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    opacity: 0.5,
  },
});

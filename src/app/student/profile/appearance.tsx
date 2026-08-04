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
import { useTheme } from '@/hooks/use-theme';
import { useAppTheme, ThemePreference } from '@/context/ThemeContext';

export default function ProfileAppearanceScreen() {
  const router = useRouter();
  const colors = useTheme();
  const { themePreference, setThemePreference, isDark } = useAppTheme();

  const [hapticsEnabled, setHapticsEnabled] = useState(true);

  const handleClearCache = () => {
    Alert.alert('Clear Cache', 'Local image and layout cache cleared successfully.', [{ text: 'OK' }]);
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header Bar */}
      <View style={[styles.headerBar, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Appearance & Theme</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

        {/* VISUAL THEME PREVIEW SELECTOR (MATCHING REFERENCE DESIGN) */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Visual Theme</Text>

        <View style={[styles.groupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          <View style={styles.themePickerRow}>

            {/* 1. LIGHT THEME CARD */}
            <TouchableOpacity
              style={styles.themeOption}
              onPress={() => setThemePreference('light')}
              activeOpacity={0.8}>
              <View style={[
                styles.deviceMockup,
                styles.lightMockup,
                themePreference === 'light' && styles.selectedMockupBorder,
              ]}>
                <View style={styles.mockupHeaderLight} />
                <View style={styles.mockupCardLight} />
                <View style={styles.mockupPillLight} />
                <View style={styles.mockupNavLight} />
              </View>
              <Text style={[styles.themeLabel, { color: colors.text }]}>Light</Text>
              <View style={[styles.radioCircle, { borderColor: themePreference === 'light' ? colors.text : colors.border }]}>
                {themePreference === 'light' && <View style={[styles.radioDot, { backgroundColor: colors.text }]} />}
              </View>
            </TouchableOpacity>

            {/* 2. DARK THEME CARD */}
            <TouchableOpacity
              style={styles.themeOption}
              onPress={() => setThemePreference('dark')}
              activeOpacity={0.8}>
              <View style={[
                styles.deviceMockup,
                styles.darkMockup,
                themePreference === 'dark' && styles.selectedMockupBorder,
              ]}>
                <View style={styles.mockupHeaderDark} />
                <View style={styles.mockupCardDark} />
                <View style={styles.mockupPillDark} />
                <View style={styles.mockupNavDark} />
              </View>
              <Text style={[styles.themeLabel, { color: colors.text }]}>Dark</Text>
              <View style={[styles.radioCircle, { borderColor: themePreference === 'dark' ? colors.text : colors.border }]}>
                {themePreference === 'dark' && <View style={[styles.radioDot, { backgroundColor: colors.text }]} />}
              </View>
            </TouchableOpacity>

            {/* 3. SYSTEM THEME CARD (SPLIT LIGHT / DARK) */}
            <TouchableOpacity
              style={styles.themeOption}
              onPress={() => setThemePreference('system')}
              activeOpacity={0.8}>
              <View style={[
                styles.deviceMockup,
                styles.splitMockup,
                themePreference === 'system' && styles.selectedMockupBorder,
              ]}>
                {/* Left Half: Light */}
                <View style={styles.splitHalfLight}>
                  <View style={styles.mockupHeaderLight} />
                  <View style={styles.mockupCardLight} />
                  <View style={styles.mockupPillLight} />
                </View>
                {/* Right Half: Dark */}
                <View style={styles.splitHalfDark}>
                  <View style={styles.mockupHeaderDark} />
                  <View style={styles.mockupCardDark} />
                  <View style={styles.mockupPillDark} />
                </View>
              </View>
              <Text style={[styles.themeLabel, { color: colors.text }]}>System</Text>
              <View style={[styles.radioCircle, { borderColor: themePreference === 'system' ? colors.text : colors.border }]}>
                {themePreference === 'system' && <View style={[styles.radioDot, { backgroundColor: colors.text }]} />}
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* SECTION 2: INTERACTION & HAPTICS */}
        <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 24 }]}>Interaction & System</Text>
        <View style={[styles.groupCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
          {/* Haptics Switch */}
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="hardware-chip" size={20} color={colors.text} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Haptic Feedback</Text>
                <Text style={[styles.settingSub, { color: colors.textMuted }]}>Vibration on buttons & rewards</Text>
              </View>
            </View>
            <Switch
              value={hapticsEnabled}
              onValueChange={setHapticsEnabled}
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
    fontFamily: 'Inter_700Bold',
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
    marginBottom: 10,
  },
  groupCard: {
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  themePickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  themeOption: {
    flex: 1,
    alignItems: 'center',
  },
  deviceMockup: {
    width: '100%',
    height: 110,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 8,
    overflow: 'hidden',
    marginBottom: 10,
  },
  selectedMockupBorder: {
    borderColor: '#F59E0B',
    borderWidth: 2.5,
  },
  lightMockup: {
    backgroundColor: '#F8FAFC',
  },
  darkMockup: {
    backgroundColor: '#0F172A',
  },
  splitMockup: {
    flexDirection: 'row',
    padding: 0,
  },
  splitHalfLight: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 6,
    borderRightWidth: 1,
    borderRightColor: '#CBD5E1',
  },
  splitHalfDark: {
    flex: 1,
    backgroundColor: '#0F172A',
    padding: 6,
  },
  mockupHeaderLight: {
    height: 12,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
    marginBottom: 6,
  },
  mockupCardLight: {
    height: 38,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    marginBottom: 6,
  },
  mockupPillLight: {
    height: 8,
    width: '60%',
    borderRadius: 4,
    backgroundColor: '#0F172A',
  },
  mockupNavLight: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#CBD5E1',
    marginTop: 'auto',
  },
  mockupHeaderDark: {
    height: 12,
    borderRadius: 6,
    backgroundColor: '#1E293B',
    marginBottom: 6,
  },
  mockupCardDark: {
    height: 38,
    borderRadius: 8,
    backgroundColor: '#334155',
    marginBottom: 6,
  },
  mockupPillDark: {
    height: 8,
    width: '60%',
    borderRadius: 4,
    backgroundColor: '#F8FAFC',
  },
  mockupNavDark: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#475569',
    marginTop: 'auto',
  },
  themeLabel: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 8,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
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
    fontFamily: 'Inter_600SemiBold',
  },
  settingSub: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginTop: 2,
  },
  divider: {
    height: 1,
    opacity: 0.5,
  },
});

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/hooks/use-theme';

import { Colors } from '@/constants/theme';

const { width } = Dimensions.get('window');

export default function
 StartScreen() {
  const router = useRouter();
  const colors = useTheme();
  const styles = makeStyles(colors);

  return (
    <View style={styles.container}>
      {/* Atmospheric Ambient Glow Points */}
      <View style={styles.ambientGlowTop} />
      <View style={styles.ambientGlowCenter} />

      <SafeAreaView style={styles.safeArea}>
        {/* Header Branding */}
        <View style={styles.topHeader}>
          <View style={styles.brandRow}>
            <View style={styles.brandIconBadge}>
              <Ionicons name="gift" size={20} color={colors.primaryLight} />
            </View>
            <Text style={styles.brandName}>RewardsHub</Text>
          </View>
        </View>

        {/* Main Clean Stacked Headline */}
        <View style={styles.heroTextContainer}>
          <Text style={styles.heroTitleMain}>Discover</Text>
          <Text style={styles.heroTitleMain}>Nearby</Text>
          <Text style={styles.heroTitleMain}>Rewards</Text>
        </View>

        {/* Bottom CTA Block */}
        <View style={styles.bottomSection}>
          <Text style={styles.subtitle}>
            Earn points by completing daily quests and redeem exclusive rewards.
          </Text>

          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={styles.pillButton}
              onPress={() => router.push('/auth/sign-in')}
              activeOpacity={0.85}>
              <Text style={styles.pillButtonText}>Sign In</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryPillButton}
              onPress={() => router.push('/auth/sign-up')}
              activeOpacity={0.85}>
              <Text style={styles.secondaryPillButtonText}>Create Account</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      position: 'relative',
    },
    ambientGlowTop: {
      position: 'absolute',
      top: -120,
      right: -60,
      width: width * 1.1,
      height: width * 1.1,
      borderRadius: (width * 1.1) / 2,
      backgroundColor: 'rgba(16, 185, 129, 0.08)',
    },
    ambientGlowCenter: {
      position: 'absolute',
      top: '35%',
      left: -100,
      width: width * 0.9,
      height: width * 0.9,
      borderRadius: (width * 0.9) / 2,
      backgroundColor: 'rgba(5, 150, 105, 0.05)',
    },
    safeArea: {
      flex: 1,
      justifyContent: 'space-between',
      paddingHorizontal: 28,
      paddingTop: Platform.OS === 'android' ? 36 : 16,
      paddingBottom: Platform.OS === 'ios' ? 20 : 28,
    },
    topHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    brandIconBadge: {
      width: 36,
      height: 36,
      borderRadius: 7,
      backgroundColor: 'rgba(16, 185, 129, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.25)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    brandName: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: 0.5,
    },
    heroTextContainer: {
      marginTop: 20,
    },
    heroTitleMain: {
      fontSize: 56,
      fontWeight: '900',
      color: colors.text,
      lineHeight: 64,
      letterSpacing: -1,
    },
    bottomSection: {
      gap: 18,
      marginBottom: 10,
    },
    buttonGroup: {
      gap: 12,
    },
    subtitle: {
      fontSize: 15,
      color: colors.textMuted,
      lineHeight: 22,
      opacity: 0.85,
      fontWeight: '400',
    },
    pillButton: {
      backgroundColor: colors.primary,
      height: 56,
      borderRadius: 23,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 16,
      elevation: 10,
    },
    pillButtonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },
    secondaryPillButton: {
      backgroundColor: colors.cardBackground,
      height: 56,
      borderRadius: 23,
      borderWidth: 1.5,
      borderColor: colors.border,
      justifyContent: 'center',
      alignItems: 'center',
    },
    secondaryPillButtonText: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '600',
    },
  });
}

import type { ReactNode } from 'react';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBeaconColors } from '@/components/beacon/beacon-controls';
import { beacon } from '@/constants/beacon';

const mark = require('../../../assets/images/beacon-mark.svg');
const artwork = require('../../../assets/images/beacon-guiding-light.png');

export function BeaconMark({ width = 32 }: { width?: number }) {
  return <Image source={mark} contentFit="contain" style={{ width, height: width * 102.467 / 116 }} />;
}

export function BeaconLockup() {
  return (
    <View style={styles.lockup}>
      <BeaconMark />
      <Text style={styles.wordmark}>Beacon</Text>
    </View>
  );
}

export function BeaconArtwork({ position = 'center' }: { position?: 'center' | 'top' }) {
  return <Image source={artwork} contentFit="cover" contentPosition={position} style={StyleSheet.absoluteFill} />;
}

export function BeaconAuthLayout({
  title, description, headline, onBack, children, footer,
}: {
  title: string;
  description?: string;
  headline?: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const colors = useBeaconColors();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: colors.surface }]}
    >
      <StatusBar style="light" />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.hero, { paddingTop: insets.top + 10 }]}>
          <BeaconArtwork />
          <View style={styles.heroShade} pointerEvents="none" />
          <View style={styles.heroInner}>
            {onBack && (
              <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
                <Ionicons name="chevron-back" size={18} color={beacon.onForest} />
                <Text style={styles.backText}>Back</Text>
              </Pressable>
            )}
            {headline ? <Text style={styles.headline}>{headline}</Text> : <BeaconLockup />}
          </View>
        </View>
        <View style={[styles.sheet, {
          backgroundColor: colors.surface,
          paddingBottom: insets.bottom + 18,
        }]}>
          <View style={styles.content}>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>
              {description && <Text style={[styles.description, { color: colors.muted }]}>{description}</Text>}
            </View>
            <View style={styles.form}>{children}</View>
            {footer && <View style={styles.footer}>{footer}</View>}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  hero: { backgroundColor: beacon.forest, minHeight: 228, justifyContent: 'center', paddingBottom: 52 },
  heroShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 15, 9, 0.23)' },
  heroInner: { width: '100%', maxWidth: 500, alignSelf: 'center', paddingHorizontal: 24, gap: 14 },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  wordmark: { fontFamily: beacon.font.display, fontSize: 24, color: beacon.onForest },
  back: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4 },
  backText: { fontFamily: beacon.font.label, fontSize: 14, color: beacon.onForest },
  headline: { fontFamily: beacon.font.display, fontSize: 32, color: beacon.onForest },
  sheet: { flexGrow: 1, marginTop: -24, borderTopLeftRadius: beacon.radius.sheet, borderTopRightRadius: beacon.radius.sheet },
  content: { flexGrow: 1, width: '100%', maxWidth: 500, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 24, gap: 20 },
  heading: { gap: 9 },
  title: { fontFamily: beacon.font.display, fontSize: 28, textAlign: 'center' },
  description: { fontFamily: beacon.font.body, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  form: { gap: 16 },
  footer: { flexGrow: 1, justifyContent: 'flex-end' },
});

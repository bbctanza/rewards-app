import { Redirect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { BeaconArtwork, BeaconLockup } from '@/components/beacon/beacon-auth-layout';
import { BeaconButton } from '@/components/beacon/beacon-controls';
import { beacon } from '@/constants/beacon';
import { useAuth } from '@/context/AuthContext';

export default function WelcomeScreen() {
  const router = useRouter();
  const { session, role } = useAuth();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const heroHeight = Math.min(536, Math.max(275, height * 0.64));

  if (session && role) {
    const home = role === 'admin' ? '/admin' : role === 'staff' ? '/staff' : '/student';
    return <Redirect href={home} />;
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.scroll} contentInsetAdjustmentBehavior="never">
      <StatusBar style="light" />
      <View style={[styles.art, { height: heroHeight }]} pointerEvents="none">
        <BeaconArtwork position="top" />
        <Svg width="100%" height={145} style={styles.fade}>
          <Defs>
            <LinearGradient id="welcome-fade" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0" stopColor={beacon.forest} stopOpacity={0} />
              <Stop offset="1" stopColor={beacon.forest} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#welcome-fade)" />
        </Svg>
      </View>
      <View style={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }]}>
        <BeaconLockup />
        <View style={{ minHeight: Math.max(104, heroHeight - 170) }} />
        <View style={styles.message}>
          <Text accessibilityRole="header" style={styles.title}>Let your light{'\n'}shine.</Text>
          <Text style={styles.subtitle}>Discover activities, earn points, and track your progress.</Text>
          <View style={styles.actions}>
            <BeaconButton label="Get started" variant="gold" onPress={() => router.push('/auth/sign-up')} />
            <BeaconButton label="Sign in" variant="on-forest" onPress={() => router.push('/auth/sign-in')} />
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: beacon.forest },
  scroll: { flexGrow: 1 },
  art: { position: 'absolute', top: 0, left: 0, right: 0 },
  fade: { position: 'absolute', bottom: 0 },
  content: { flexGrow: 1, width: '100%', maxWidth: 500, alignSelf: 'center', paddingHorizontal: 24 },
  message: { flexGrow: 1, justifyContent: 'flex-end', gap: 16 },
  title: { fontFamily: beacon.font.display, fontSize: 46, color: beacon.onForest, letterSpacing: -1.4 },
  subtitle: { fontFamily: beacon.font.body, fontSize: 16, lineHeight: 23, color: beacon.mutedOnForest },
  actions: { gap: 12 },
});

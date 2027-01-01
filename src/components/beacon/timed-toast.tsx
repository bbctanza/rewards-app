import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMemberPalette } from '@/components/beacon/member-page';
import { memberType } from '@/components/beacon/member-ui';

export function TimedToast({ title, message, onDismiss, duration = 4000 }: {
  title: string; message: string; onDismiss: () => void; duration?: number;
}) {
  const palette = useMemberPalette();
  const { top } = useSafeAreaInsets();
  const [progress] = useState(() => new Animated.Value(1));

  useEffect(() => {
    const animation = Animated.timing(progress, { toValue: 0, duration, easing: Easing.linear, useNativeDriver: false });
    animation.start(({ finished }) => { if (finished) onDismiss(); });
    return () => animation.stop();
  }, [duration, onDismiss, progress]);

  return (
    <View pointerEvents="box-none" style={[styles.position, { top: top + 8 }]}>
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Ionicons name="alert-circle-outline" size={24} color={palette.isDark ? '#FFB4AB' : '#B3261E'} />
        <View style={styles.copy}>
          <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
          <Text style={[styles.message, { color: palette.muted }]}>{message}</Text>
        </View>
        <View style={[styles.track, { backgroundColor: palette.field }]}>
          <Animated.View style={[styles.progress, { backgroundColor: palette.isDark ? '#FFB4AB' : '#B3261E', width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', left: 16, right: 16, zIndex: 100 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 10, padding: 14, paddingBottom: 17, overflow: 'hidden', elevation: 5 },
  copy: { flex: 1, gap: 3 },
  title: { ...memberType.heading, fontSize: 14 },
  message: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18 },
  track: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3 },
  progress: { height: '100%' },
});

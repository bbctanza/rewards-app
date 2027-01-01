import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { useMemberPalette } from '@/components/beacon/member-page';

export function MemberSkeleton({ kind = 'cards', hero = false, label = 'Loading', count = 3 }: {
  kind?: 'cards' | 'rows'; hero?: boolean; label?: string; count?: number;
}) {
  const palette = useMemberPalette();
  const [opacity] = useState(() => new Animated.Value(0.65));

  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    let active = true;
    const start = (reduced: boolean) => {
      animation?.stop();
      opacity.setValue(reduced ? 1 : 0.55);
      if (!reduced && active) {
        animation = Animated.loop(Animated.sequence([
          Animated.timing(opacity, { toValue: 1, duration: 900, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.55, duration: 900, useNativeDriver: true }),
        ]));
        animation.start();
      }
    };
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => { if (active) start(reduced); }).catch(() => { if (active) start(false); });
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', start);
    return () => { active = false; listener.remove(); animation?.stop(); };
  }, [opacity]);

  const block = { backgroundColor: palette.isDark ? '#395144' : '#DDE7DF' };
  return (
    <Animated.View accessibilityRole="progressbar" accessibilityLabel={label} style={[styles.group, { opacity }]}>
      {hero && <View style={[styles.hero, { backgroundColor: palette.soft }]}>
        <View style={[styles.line, styles.short, block]} />
        <View style={[styles.line, styles.large, block]} />
        <View style={[styles.line, styles.medium, block]} />
      </View>}
      {kind === 'cards' ? [0, 1].map((row) => (
        <View key={row} style={styles.cardRow}>
          {[0, 1].map((column) => <View key={column} style={[styles.card, { backgroundColor: palette.field }]}>
            <View style={[styles.icon, block]} />
            <View style={[styles.line, styles.cardTitle, block]} />
            <View style={[styles.line, styles.cardDetail, block]} />
          </View>)}
        </View>
      )) : Array.from({ length: count }, (_, row) => (
        <View key={row} style={[styles.row, { backgroundColor: palette.field }]}>
          <View style={[styles.rowIcon, block]} />
          <View style={styles.rowLines}><View style={[styles.line, styles.medium, block]} /><View style={[styles.line, styles.short, block]} /></View>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  hero: { minHeight: 156, borderRadius: 10, padding: 20, justifyContent: 'center', gap: 12 },
  line: { height: 12, borderRadius: 6 },
  short: { width: '35%' },
  medium: { width: '62%' },
  large: { width: '75%', height: 24 },
  cardRow: { flexDirection: 'row', gap: 12 },
  card: { flex: 1, aspectRatio: 1, borderRadius: 10, padding: 12, alignItems: 'center', justifyContent: 'center', gap: 10 },
  icon: { width: 48, height: 48, borderRadius: 10 },
  cardTitle: { width: '72%', height: 14 },
  cardDetail: { width: '48%' },
  row: { minHeight: 72, borderRadius: 10, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: { width: 44, height: 44, borderRadius: 22 },
  rowLines: { flex: 1, gap: 8 },
});

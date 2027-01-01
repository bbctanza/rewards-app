import { useId, useState, type ReactNode } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useBeaconColors } from '@/components/beacon/beacon-controls';
import { beacon } from '@/constants/beacon';
import { useAppTheme } from '@/context/ThemeContext';

type Icon = keyof typeof Ionicons.glyphMap;

export function MemberHeading({ title, description, action }: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  const colors = useBeaconColors();
  return (
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text accessibilityRole="header" style={[styles.headingTitle, { color: colors.text }]}>{title}</Text>
        {description && <Text style={[styles.description, { color: colors.muted }]}>{description}</Text>}
      </View>
      {action}
    </View>
  );
}

export function MemberHero({ children, style, home = false }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  home?: boolean;
}) {
  const { isDark } = useAppTheme();
  const gradientId = useId().replace(/[^a-z0-9_-]/gi, '');
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const angle = (home ? 132.62892385289342 : 135) * Math.PI / 180;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const halfSpan = (dx * width + dy * height) / 2;

  return (
    <View style={[styles.hero, style]} onLayout={({ nativeEvent }) => {
      const { width: nextWidth, height: nextHeight } = nativeEvent.layout;
      setSize((size) => size.width === nextWidth && size.height === nextHeight
        ? size : { width: nextWidth, height: nextHeight });
    }}>
      {width > 0 && height > 0 && (
        <Svg pointerEvents="none" style={styles.gradient} width={width} height={height}>
          <Defs>
            <LinearGradient id={gradientId} gradientUnits="userSpaceOnUse"
              x1={width / 2 - dx * halfSpan} y1={height / 2 - dy * halfSpan}
              x2={width / 2 + dx * halfSpan} y2={height / 2 + dy * halfSpan}>
              <Stop offset={home ? '14.667%' : '0%'} stopColor={home ? '#0A3829' : '#082C22'} />
              <Stop offset={home ? '53.333%' : '58%'} stopColor={home ? '#0F7651' : '#086747'} />
              <Stop offset={home ? '81.333%' : '100%'} stopColor={home ? '#89C9A1' : isDark ? '#286951' : '#528E72'} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={height} fill={`url(#${gradientId})`} />
        </Svg>
      )}
      {children}
    </View>
  );
}

export function MemberIcon({ name, tone = 'green' }: { name: Icon; tone?: 'green' | 'gold' }) {
  const { isDark } = useAppTheme();
  const gold = tone === 'gold';
  return (
    <View style={[styles.icon, {
      backgroundColor: gold ? (isDark ? '#51431D' : '#FFF0C4') : (isDark ? '#2B533F' : '#C9E8D4'),
    }]}>
      <Ionicons name={name} size={22} color={gold ? (isDark ? '#FFE193' : '#805500') : (isDark ? '#C0EFCE' : '#006844')} />
    </View>
  );
}

export function MemberAction({ label, icon, onPress }: { label: string; icon: Icon; onPress: () => void }) {
  const colors = useBeaconColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [
      styles.action, { backgroundColor: colors.field, opacity: pressed ? 0.75 : 1 },
    ]}>
      <Ionicons name={icon} size={17} color={colors.link} />
      <Text style={[styles.actionLabel, { color: colors.link }]}>{label}</Text>
    </Pressable>
  );
}

export function MemberRow({ title, description, icon, imageUrl, trailing, children, onPress }: {
  title: string;
  description?: string;
  icon: Icon;
  imageUrl?: string | null;
  trailing?: ReactNode;
  children?: ReactNode;
  onPress?: () => void;
}) {
  const colors = useBeaconColors();
  const { isDark } = useAppTheme();
  const contents = (
    <>
      {imageUrl ? <Image source={imageUrl} contentFit="cover" style={styles.rowImage} /> : <MemberIcon name={icon} />}
      <View style={styles.rowCopy}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        {description && <Text style={[styles.description, { color: colors.muted }]}>{description}</Text>}
        {children}
      </View>
      {trailing}
      {onPress && <Ionicons name="chevron-forward" size={16} color={colors.link} />}
    </>
  );
  const rowStyle = [styles.row, { backgroundColor: isDark ? colors.field : '#EBF0EB' }];
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={description} onPress={onPress} style={({ pressed }) => [rowStyle, pressed && { opacity: 0.78 }]}>
      {contents}
    </Pressable>
  ) : <View style={rowStyle}>{contents}</View>;
}

export const memberType = StyleSheet.create({
  title: { fontFamily: beacon.font.display, includeFontPadding: false },
  heading: { fontFamily: beacon.font.heading, includeFontPadding: false },
  label: { fontFamily: beacon.font.label, includeFontPadding: false },
  button: { fontFamily: beacon.font.heading, includeFontPadding: false, lineHeight: 20, textAlign: 'center' },
});

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headingCopy: { flex: 1, gap: 6 },
  headingTitle: { ...memberType.title, fontSize: 30, letterSpacing: -0.7 },
  description: { fontFamily: beacon.font.body, fontSize: 13, lineHeight: 19, includeFontPadding: false },
  hero: { backgroundColor: beacon.forest, overflow: 'hidden', borderRadius: 10, padding: 20, gap: 12 },
  gradient: { position: 'absolute', top: 0, left: 0 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  action: { minHeight: 44, paddingHorizontal: 12, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionLabel: { ...memberType.button, fontSize: 13 },
  row: { minHeight: 72, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowImage: { width: 44, height: 44, borderRadius: 10 },
  rowCopy: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { ...memberType.heading, fontSize: 16 },
});

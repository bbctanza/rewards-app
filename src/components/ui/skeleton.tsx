import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/use-theme';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({
  width = '100%',
  height = 20,
  borderRadius = 8,
  style,
}: SkeletonProps) {
  const colors = useTheme();
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.7,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: colors.border,
          opacity,
        },
        style,
      ]}
    />
  );
}

// Preset Skeleton Cards for Quick Reuse

export function SkeletonCard() {
  const colors = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.cardBackground, borderColor: colors.border },
      ]}
    >
      <View style={styles.cardHeader}>
        <Skeleton width={44} height={44} borderRadius={22} />
        <View style={styles.cardHeaderInfo}>
          <Skeleton width="65%" height={16} borderRadius={6} />
          <Skeleton width="40%" height={12} borderRadius={4} style={{ marginTop: 8 }} />
        </View>
        <Skeleton width={50} height={22} borderRadius={11} />
      </View>
      <Skeleton width="90%" height={14} borderRadius={4} style={{ marginTop: 12 }} />
    </View>
  );
}

export function SkeletonRewardCard() {
  const colors = useTheme();
  return (
    <View
      style={[
        styles.gridCard,
        { backgroundColor: colors.cardBackground, borderColor: colors.border },
      ]}
    >
      <Skeleton width="100%" height={110} borderRadius={8} />
      <Skeleton width="80%" height={16} borderRadius={6} style={{ marginTop: 12 }} />
      <Skeleton width="50%" height={14} borderRadius={4} style={{ marginTop: 8 }} />
      <Skeleton width="100%" height={36} borderRadius={8} style={{ marginTop: 14 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    overflow: 'hidden',
  },
  card: {
    borderRadius: 10,
    padding: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardHeaderInfo: {
    flex: 1,
    marginLeft: 12,
  },
  gridCard: {
    flex: 1,
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
});

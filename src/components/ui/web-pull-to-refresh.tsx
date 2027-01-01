import React, { useMemo, useState } from 'react';
import {
  Platform,
  View,
  PanResponder,
  Animated,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';

interface WebPullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  refreshing: boolean;
  children: React.ReactNode;
  tintColor?: string;
  enabled?: boolean;
}

const PULL_THRESHOLD = 70;

export function WebPullToRefresh({
  onRefresh,
  refreshing,
  children,
  tintColor = '#10B981',
  enabled = true,
}: WebPullToRefreshProps) {
  const [pullDistance] = useState(() => new Animated.Value(0));
  const [isPulling, setIsPulling] = useState(false);

  const panResponder = useMemo(() => (
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (event, gestureState) => {
        // A nested ScrollView may be scrolled even when the document is at the top.
        let element = event.nativeEvent.target as unknown as HTMLElement | null;
        while (element && typeof element === 'object') {
          if (typeof element.scrollTop === 'number' && element.scrollTop > 0) return false;
          element = element.parentElement;
        }
        const scrollTop = typeof window !== 'undefined' ? (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0) : 0;
        if (enabled && !refreshing && scrollTop <= 0 && gestureState.dy > 8 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx)) {
          return true;
        }
        return false;
      },
      onPanResponderGrant: () => {
        setIsPulling(true);
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          // Resistance formula for smooth dragging
          const damped = Math.min(gestureState.dy * 0.45, PULL_THRESHOLD + 20);
          pullDistance.setValue(damped);
        }
      },
      onPanResponderTerminate: () => {
        setIsPulling(false);
        Animated.timing(pullDistance, { toValue: 0, duration: 200, useNativeDriver: false }).start();
      },
      onPanResponderRelease: async (_, gestureState) => {
        setIsPulling(false);
        if (gestureState.dy * 0.45 >= PULL_THRESHOLD && !refreshing) {
          Animated.timing(pullDistance, {
            toValue: PULL_THRESHOLD,
            duration: 150,
            useNativeDriver: false,
          }).start();

          try {
            await onRefresh();
          } finally {
            Animated.timing(pullDistance, {
              toValue: 0,
              duration: 250,
              useNativeDriver: false,
            }).start();
          }
        } else {
          Animated.timing(pullDistance, {
            toValue: 0,
            duration: 200,
            useNativeDriver: false,
          }).start();
        }
      },
    })
  ), [enabled, onRefresh, pullDistance, refreshing]);

  if (Platform.OS !== 'web' || !enabled) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <Animated.View
        style={[
          styles.refreshIndicatorContainer,
          {
            height: pullDistance,
            opacity: pullDistance.interpolate({
              inputRange: [0, PULL_THRESHOLD],
              outputRange: [0, 1],
            }),
          },
        ]}
      >
        <ActivityIndicator
          size="small"
          color={tintColor}
          animating={refreshing || isPulling}
        />
      </Animated.View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  refreshIndicatorContainer: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
});
